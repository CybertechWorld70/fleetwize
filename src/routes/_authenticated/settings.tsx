import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BookCheck, KeyRound, Loader2, Palette, Smartphone } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/fleet/AppShell";
import { useMe } from "@/components/fleet/facility-scope";
import { PageHeader, Panel } from "@/components/fleet/PageHeader";
import { PermissionSummary } from "@/components/fleet/users/PermissionSummary";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { ROLE_LABEL } from "@/lib/domain";
import { passwordProblem } from "@/lib/passwords";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Profile & settings — Fleetwize" },
      { name: "description", content: "Your profile, password, facility access and workspace references." },
      { property: "og:title", content: "Profile & settings — Fleetwize" },
      { property: "og:description", content: "Manage your Fleetwize profile and password." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

const LINKS = [
  { to: "/design-system" as const, label: "Design system", desc: "Colours, type, components and states", icon: Palette },
  { to: "/field" as const, label: "Field app", desc: "Phone screens for Vehicle Analysts", icon: Smartphone },
];

function SettingsPage() {
  return (
    <AppShell>
      <SettingsContent />
    </AppShell>
  );
}

function SettingsContent() {
  const me = useMe();
  return (
    <>
      <PageHeader eyebrow="Workspace" title="Profile & settings" description="Your details, password and what you can access." />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ProfileForm />
        <PasswordForm />
      </div>
      <Panel title="Your access">
        <div className="grid gap-5 p-5 md:grid-cols-2">
          <ul className="space-y-2 text-sm">
            {me.isSystemAdmin && <li className="font-medium text-primary">{ROLE_LABEL.system_admin} · all facilities</li>}
            {me.assignments.map((a) => (
              <li key={a.facilityId}>
                <span className="font-medium">{me.facilities.find((f) => f.id === a.facilityId)?.name ?? "Facility"}</span>
                <span className="text-muted-foreground"> · {ROLE_LABEL[a.role]}</span>
              </li>
            ))}
            <li className="pt-2 text-xs text-muted-foreground">
              Only a Vehicle Manager or System Admin can change your access — nobody can change their own.
            </li>
          </ul>
          <PermissionSummary roles={[...(me.isSystemAdmin ? (["system_admin"] as const) : []), ...me.assignments.map((a) => a.role)]} />
        </div>
      </Panel>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {LINKS.map(({ to, label, desc, icon: Icon }) => (
          <Link key={to} to={to} className="surface-card group flex items-center gap-4 p-5 hover:shadow-raised">
            <span className="flex size-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <Icon className="size-5" />
            </span>
            <span className="flex-1">
              <span className="block font-semibold">{label}</span>
              <span className="block text-xs text-muted-foreground">{desc}</span>
            </span>
            <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </Link>
        ))}
      </div>
      <Panel title="Decision log">
        <div className="flex items-start gap-3 p-5 text-sm">
          <BookCheck className="mt-0.5 size-5 shrink-0 text-primary" />
          <p className="text-muted-foreground">
            Approved and provisional business rules are recorded in the project's decision log (docs/decisions). Provisional rules
            follow the documented proposals and are reviewed at the end of each milestone.
          </p>
        </div>
      </Panel>
    </>
  );
}

function ProfileForm() {
  const me = useMe();
  const queryClient = useQueryClient();
  const [fullName, setFullName] = useState(me.fullName);
  const [phone, setPhone] = useState(me.phone ?? "");

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("profiles")
        .update({ full_name: fullName.trim(), phone: phone.trim() || null })
        .eq("id", me.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Profile saved");
      await queryClient.invalidateQueries({ queryKey: ["me"] });
    },
    onError: () => toast.error("Could not save your profile"),
  });

  return (
    <Panel title="Profile">
      <form
        className="space-y-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="profile-name">Full name</Label>
          <Input id="profile-name" value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={120} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="profile-email">Email</Label>
          <Input id="profile-email" value={me.email} disabled />
          <p className="text-xs text-muted-foreground">Only an administrator can change your email.</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="profile-phone">Phone</Label>
          <Input id="profile-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} />
        </div>
        <Button type="submit" disabled={save.isPending || fullName.trim().length < 2}>
          {save.isPending && <Loader2 className="animate-spin" />} Save profile
        </Button>
      </form>
    </Panel>
  );
}

function PasswordForm() {
  const me = useMe();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const problem = passwordProblem(next, confirm);
    if (problem) return setError(problem);
    if (!current) return setError("Enter your current password.");
    setBusy(true);
    // Confirm the current password first, then change it.
    const check = await supabase.auth.signInWithPassword({ email: me.email, password: current });
    if (check.error) {
      setBusy(false);
      return setError("Your current password is incorrect.");
    }
    const { error } = await supabase.auth.updateUser({ password: next, current_password: current });
    setBusy(false);
    if (error) {
      const m = error.message.toLowerCase();
      return setError(
        m.includes("pwned") || m.includes("leaked") || m.includes("weak")
          ? "That password has appeared in a known data breach or is too weak. Choose a different one."
          : m.includes("same")
            ? "Choose a password different from your current one."
            : "We couldn't change your password. Please try again.",
      );
    }
    setCurrent("");
    setNext("");
    setConfirm("");
    toast.success("Password changed");
  }

  const googleOnly = me.signInMethods.length > 0 && !me.signInMethods.includes("email");

  return (
    <Panel title="Password">
      {googleOnly ? (
        <div className="space-y-3 p-5 text-sm text-muted-foreground">
          <p>You sign in with Google, so there's no Fleetwize password to change.</p>
          <p>
            To add one, sign out and use <span className="font-medium text-foreground">Forgot password?</span> on the sign-in
            page.
          </p>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4 p-5" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="pw-current">Current password</Label>
            <Input id="pw-current" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pw-new">New password</Label>
              <Input id="pw-new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pw-confirm">Confirm new password</Label>
              <Input id="pw-confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </div>
          </div>
          {error && <p className="text-sm text-danger">{error}</p>}
          <Button type="submit" variant="outline" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <KeyRound />} Change password
          </Button>
        </form>
      )}
    </Panel>
  );
}
