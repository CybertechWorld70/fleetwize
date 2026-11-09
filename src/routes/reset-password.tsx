import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlertCircle, CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { FullLogo } from "@/components/fleet/Wordmark";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { passwordProblem } from "@/lib/passwords";
import { meQueryOptions } from "@/lib/session";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set your password — Fleetwize" },
      { name: "description", content: "Accept your Fleetwize invitation or choose a new password." },
      { property: "og:title", content: "Set your password — Fleetwize" },
      { property: "og:description", content: "Single-use link to set a Fleetwize password." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPasswordPage,
});

type LinkKind = "invite" | "recovery";
type Phase = "checking" | "ready" | "invalid" | "done";

function ResetPasswordPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<LinkKind>("recovery");
  const [phase, setPhase] = useState<Phase>("checking");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Read the link details before the sign-in client consumes the URL fragment.
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const query = new URLSearchParams(window.location.search);
    const type = hash.get("type") ?? query.get("type");
    if (type === "invite" || type === "signup") setKind("invite");
    const errDesc = hash.get("error_description") ?? query.get("error_description");
    if (errDesc) {
      setLinkError(
        errDesc.toLowerCase().includes("expired")
          ? "This link has expired. Links work once and only for a limited time."
          : "This link is no longer valid.",
      );
      setPhase("invalid");
      return;
    }

    let settled = false;
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setKind("recovery");
      if (session && !settled) {
        settled = true;
        setPhase("ready");
      }
    });
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session && !settled) {
        settled = true;
        setPhase("ready");
      }
    });
    const timer = window.setTimeout(() => {
      if (!settled) setPhase("invalid");
    }, 4000);
    return () => {
      window.clearTimeout(timer);
      sub.subscription.unsubscribe();
    };
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const problem = passwordProblem(password, confirm);
    if (problem) return setError(problem);
    setBusy(true);
    // Recovery and invitation sessions are exempt from the current-password check.
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      const m = error.message.toLowerCase();
      return setError(
        m.includes("pwned") || m.includes("leaked") || m.includes("weak")
          ? "That password has appeared in a known data breach or is too weak. Choose a different one."
          : m.includes("same")
            ? "Choose a password different from your current one."
            : "We couldn't save your password. Please try again.",
      );
    }
    setPhase("done");
    await queryClient.invalidateQueries({ queryKey: meQueryOptions.queryKey });
    window.setTimeout(() => void navigate({ to: "/overview", replace: true }), 1200);
  }

  const title = kind === "invite" ? "Welcome to Fleetwize" : "Choose a new password";
  const intro =
    kind === "invite"
      ? "Set a password to activate your account. You can also sign in with Google using this same email address afterwards."
      : "Pick a password you haven't used before. At least 8 characters.";

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/60 px-4 py-10">
      <div className="surface-card w-full max-w-sm space-y-6 p-8">
        <FullLogo className="h-10 w-auto" />

        {phase === "checking" && (
          <div className="flex items-center gap-3 py-6 text-muted-foreground" aria-busy="true">
            <Loader2 className="size-5 animate-spin" /> Checking your link…
          </div>
        )}

        {phase === "invalid" && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <h1 className="type-page-title">Link not valid</h1>
              <p className="text-muted-foreground">
                {linkError ?? "This link is invalid or has already been used."} Request a new password reset, or ask
                whoever invited you to resend the invitation.
              </p>
            </div>
            <Button asChild className="w-full">
              <Link to="/auth">Back to sign in</Link>
            </Button>
          </div>
        )}

        {phase === "ready" && (
          <>
            <div className="space-y-1.5">
              <h1 className="type-page-title">{title}</h1>
              <p className="text-muted-foreground">{intro}</p>
            </div>
            {error && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <form onSubmit={onSubmit} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="new-password">New password</Label>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirm-password">Confirm password</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? <Loader2 className="animate-spin" /> : <KeyRound />}
                {kind === "invite" ? "Activate account" : "Save new password"}
              </Button>
            </form>
          </>
        )}

        {phase === "done" && (
          <div className="flex items-start gap-3 py-2">
            <CheckCircle2 className="mt-0.5 size-5 text-success" />
            <div>
              <p className="font-semibold">Password saved</p>
              <p className="text-sm text-muted-foreground">Taking you to Fleetwize…</p>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
