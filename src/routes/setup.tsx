import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { AlertCircle, Loader2, MailCheck, ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";

import { FullLogo } from "@/components/fleet/Wordmark";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { bootstrapFirstAdmin, getSetupStatus } from "@/lib/setup.functions";

export const Route = createFileRoute("/setup")({
  loader: () => getSetupStatus(),
  head: () => ({
    meta: [
      { title: "First-time setup — Fleetwize" },
      { name: "description", content: "Create the first Fleetwize System Admin account." },
      { property: "og:title", content: "First-time setup — Fleetwize" },
      { property: "og:description", content: "One-time setup of the first Fleetwize administrator." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SetupPage,
});

function SetupPage() {
  const { needsSetup } = Route.useLoaderData();
  const bootstrap = useServerFn(bootstrapFirstAdmin);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await bootstrap({ data: { fullName, email, origin: window.location.origin } });
      setSentTo(email.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/60 px-4 py-10">
      <div className="surface-card w-full max-w-md space-y-6 p-8">
        <FullLogo className="h-10 w-auto" />

        {!needsSetup && !sentTo && (
          <div className="space-y-4">
            <h1 className="type-page-title">Fleetwize is already set up</h1>
            <p className="text-muted-foreground">
              An administrator account exists. New people join by invitation from a Vehicle Manager or System Admin.
            </p>
            <Button asChild className="w-full">
              <Link to="/auth">Go to sign in</Link>
            </Button>
          </div>
        )}

        {sentTo && (
          <div className="space-y-4">
            <div className="flex size-11 items-center justify-center rounded-xl bg-success-soft text-success">
              <MailCheck className="size-5" />
            </div>
            <h1 className="type-page-title">Check your inbox</h1>
            <p className="text-muted-foreground">
              We sent an invitation to <span className="font-medium text-foreground">{sentTo}</span>. Open it and set
              your password to activate your System Admin account. Setup is now closed.
            </p>
          </div>
        )}

        {needsSetup && !sentTo && (
          <>
            <div className="space-y-1.5">
              <h1 className="type-page-title">Create the administrator account</h1>
              <p className="text-muted-foreground">
                This one-time step creates the first System Admin. Everyone else will be invited from Users &amp; roles.
              </p>
            </div>
            <p className="flex items-start gap-2 rounded-lg bg-warning-soft px-4 py-3 text-xs text-warning">
              <ShieldCheck className="mt-0.5 size-4 shrink-0" />
              Provisional rule P-11: the first account becomes System Admin. This page closes as soon as it's used.
            </p>
            {error && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <form onSubmit={onSubmit} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="setup-name">Full name</Label>
                <Input id="setup-name" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-email">Work email</Label>
                <Input
                  id="setup-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <Button type="submit" className="w-full" disabled={busy || fullName.trim().length < 2 || !email}>
                {busy && <Loader2 className="animate-spin" />} Send my invitation
              </Button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
