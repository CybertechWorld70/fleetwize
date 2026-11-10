import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { AlertCircle, ArrowLeft, Loader2, MailCheck, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";

import { GoogleButton } from "@/components/fleet/GoogleButton";
import { FullLogo } from "@/components/fleet/Wordmark";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { meQueryOptions, safeRedirect } from "@/lib/session";
import { getSetupStatus } from "@/lib/setup.functions";

const searchSchema = z.object({ redirect: z.string().optional() });

export const Route = createFileRoute("/auth")({
  validateSearch: (s) => searchSchema.parse(s),
  head: () => ({
    meta: [
      { title: "Sign in — Fleetwize" },
      { name: "description", content: "Sign in to Fleetwize with your work email or Google account." },
      { property: "og:title", content: "Sign in — Fleetwize" },
      { property: "og:description", content: "Fleetwize accounts are by invitation from your Vehicle Manager or System Admin." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Google+Sans:wght@500&display=swap" }],
  }),
  component: AuthPage,
});

/** Turn sign-in service errors into plain language (design spec M01 states). */
export function describeAuthError(message: string | undefined): string {
  const m = (message ?? "").toLowerCase();
  if (m.includes("invalid login credentials")) return "That email and password don't match. Check them and try again.";
  if (m.includes("email not confirmed")) return "Accept your invitation first — open the invitation email and set your password.";
  if (m.includes("banned")) return "This account has been deactivated. Ask a Vehicle Manager or System Admin for help.";
  if (m.includes("signup") || m.includes("sign up") || m.includes("not allowed") || m.includes("signups"))
    return "This Google account hasn't been invited to Fleetwize. Ask your Vehicle Manager or System Admin for an invitation.";
  if (m.includes("rate") || m.includes("too many")) return "Too many attempts. Wait a minute and try again.";
  if (m.includes("cancel") || m.includes("closed")) return "Google sign-in was cancelled.";
  return "We couldn't sign you in. Please try again.";
}

const REDIRECT_KEY = "fleetwize.postSignIn";

type Mode = "sign-in" | "forgot" | "forgot-sent";

function AuthPage() {
  const { redirect } = Route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fetchSetup = useServerFn(getSetupStatus);

  const [mode, setMode] = useState<Mode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"password" | "google" | "reset" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);

  const going = useRef(false);
  const goIn = async () => {
    if (going.current) return;
    going.current = true;
    const stored = window.sessionStorage.getItem(REDIRECT_KEY);
    window.sessionStorage.removeItem(REDIRECT_KEY);
    await queryClient.invalidateQueries({ queryKey: meQueryOptions.queryKey });
    await navigate({ to: safeRedirect(redirect ?? stored), replace: true });
  };

  // Already signed in (or just back from Google) → straight to the app.
  // Also learn whether first-time setup is still open.
  useEffect(() => {
    let cancelled = false;
    void supabase.auth.getSession().then(({ data }) => {
      if (!cancelled && data.session) void goIn();
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session && !cancelled) void goIn();
    });
    fetchSetup()
      .then((r) => !cancelled && setNeedsSetup(r.needsSetup))
      .catch(() => undefined);
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onPasswordSignIn(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy("password");
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(null);
    if (error) return setError(describeAuthError(error.message));
    // The sign-in listener above navigates into the app.
  }

  async function onGoogle() {
    setError(null);
    setBusy("google");
    // Return to this public page; the destination is restored once the session exists.
    if (redirect) window.sessionStorage.setItem(REDIRECT_KEY, redirect);
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: `${window.location.origin}/auth` });
    if (result.error) {
      setBusy(null);
      return setError(describeAuthError(result.error.message));
    }
    if (result.redirected) return;
    setBusy(null);
    // Session is set; the sign-in listener navigates into the app.
  }

  async function onForgot(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy("reset");
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(null);
    if (error) return setError(describeAuthError(error.message));
    setMode("forgot-sent");
  }

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-[1fr_minmax(0,560px)]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-brand p-12 text-brand-foreground lg:flex">
        <p className="type-eyebrow text-sidebar-muted">Fleetwize</p>
        <div className="max-w-md space-y-4">
          <h2 className="text-3xl font-semibold leading-tight">The operating system for fleet operations.</h2>
          <p className="text-sidebar-muted">
            Vehicle records, temporary custody, ownership transfers, maintenance and a full audit trail — across every
            facility you're responsible for.
          </p>
        </div>
        <p className="flex items-center gap-2 text-xs text-sidebar-muted">
          <ShieldCheck className="size-4 text-brand-teal" /> Access is scoped to the facilities you're assigned to.
        </p>
      </aside>

      <main className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-sm space-y-7">
          <Link to="/" aria-label="Fleetwize home" className="inline-block">
            <FullLogo className="h-11 w-auto" />
          </Link>

          {mode === "sign-in" && (
            <>
              <div className="space-y-1.5">
                <h1 className="type-page-title">Sign in</h1>
                <p className="text-muted-foreground">Use your work email or the Google account you were invited with.</p>
              </div>

              {error && (
                <Alert variant="destructive" role="alert">
                  <AlertCircle />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <GoogleButton onClick={() => void onGoogle()} disabled={busy !== null} />

              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" /> or with email <span className="h-px flex-1 bg-border" />
              </div>

              <form onSubmit={onPasswordSignIn} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <Label htmlFor="email">Work email</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Password</Label>
                    <button
                      type="button"
                      className="text-xs font-medium text-primary hover:underline"
                      onClick={() => {
                        setError(null);
                        setMode("forgot");
                      }}
                    >
                      Forgot password?
                    </button>
                  </div>
                  <Input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={busy !== null || !email || !password}>
                  {busy === "password" && <Loader2 className="animate-spin" />} Sign in
                </Button>
              </form>

              <p className="rounded-lg bg-muted px-4 py-3 text-xs text-muted-foreground">
                Fleetwize accounts are by invitation only. If you need access, ask your Vehicle Manager or System Admin
                to invite you.
              </p>

              {needsSetup && (
                <p className="text-center text-sm">
                  Setting up Fleetwize for the first time?{" "}
                  <Link to="/setup" className="font-medium text-primary hover:underline">
                    Create the administrator account
                  </Link>
                </p>
              )}
            </>
          )}

          {mode === "forgot" && (
            <>
              <div className="space-y-1.5">
                <h1 className="type-page-title">Reset your password</h1>
                <p className="text-muted-foreground">We'll email you a single-use link to choose a new password.</p>
              </div>
              {error && (
                <Alert variant="destructive" role="alert">
                  <AlertCircle />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <form onSubmit={onForgot} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <Label htmlFor="reset-email">Work email</Label>
                  <Input
                    id="reset-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={busy !== null || !email}>
                  {busy === "reset" && <Loader2 className="animate-spin" />} Send reset link
                </Button>
              </form>
              <BackToSignIn onClick={() => setMode("sign-in")} />
            </>
          )}

          {mode === "forgot-sent" && (
            <>
              <div className="flex size-11 items-center justify-center rounded-xl bg-success-soft text-success">
                <MailCheck className="size-5" />
              </div>
              <div className="space-y-1.5">
                <h1 className="type-page-title">Check your inbox</h1>
                <p className="text-muted-foreground">
                  If <span className="font-medium text-foreground">{email}</span> belongs to a Fleetwize account, a reset
                  link is on its way. The link works once and expires after an hour.
                </p>
              </div>
              <BackToSignIn onClick={() => setMode("sign-in")} />
            </>
          )}
        </div>
      </main>
    </div>
  );
}

function BackToSignIn({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
      <ArrowLeft className="size-4" /> Back to sign in
    </button>
  );
}
