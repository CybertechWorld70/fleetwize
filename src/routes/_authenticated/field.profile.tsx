import { createFileRoute, Link } from "@tanstack/react-router";
import { Building2, HelpCircle, LayoutDashboard, LogOut } from "lucide-react";

import { FieldShell } from "@/components/fleet/FieldShell";
import { useSignOut } from "@/components/fleet/AccessGate";
import { useFacilityScope, useMe } from "@/components/fleet/facility-scope";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ROLE_LABEL } from "@/lib/domain";
import { initialsOf } from "@/lib/session";

export const Route = createFileRoute("/_authenticated/field/profile")({
  head: () => ({
    meta: [
      { title: "Profile — Fleetwize" },
      { name: "description", content: "Your account, assigned facility and help." },
      { property: "og:title", content: "Profile — Fleetwize" },
      { property: "og:description", content: "Account and facility settings for the field app." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FieldProfile,
});

function FieldProfile() {
  return (
    <FieldShell title="Profile">
      <FieldProfileContent />
    </FieldShell>
  );
}

function FieldProfileContent() {
  const me = useMe();
  const signOut = useSignOut();
  const { scope, setScope, facilities } = useFacilityScope();
  const value = scope === "all" ? (facilities[0]?.id ?? "") : scope;
  const current = facilities.find((f) => f.id === value);
  const roleLabel = current?.role ? ROLE_LABEL[current.role] : me.isSystemAdmin ? ROLE_LABEL.system_admin : "";

  return (
    <>
      <div className="flex items-center gap-4 rounded-xl border bg-card p-4">
        <Avatar className="size-14">
          <AvatarFallback className="bg-accent text-base font-semibold text-accent-foreground">
            {initialsOf(me.fullName)}
          </AvatarFallback>
        </Avatar>
        <div>
          <p className="text-base font-semibold">{me.fullName}</p>
          <p className="text-sm text-muted-foreground">{me.email}</p>
          {roleLabel && <p className="text-xs text-muted-foreground">{roleLabel}{current ? ` at ${current.name}` : ""}</p>}
        </div>
      </div>

      <div className="space-y-2 rounded-xl border bg-card p-4">
        <label className="flex items-center gap-2 text-sm font-medium">
          <Building2 className="size-4 text-muted-foreground" /> Working facility
        </label>
        <Select value={value} onValueChange={setScope}>
          <SelectTrigger className="h-12 text-base">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {facilities.map((f) => (
              <SelectItem key={f.id} value={f.id}>
                {f.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">Only facilities you're assigned to are listed.</p>
      </div>

      <div className="space-y-2">
        <Button variant="outline" size="touch" className="w-full justify-start" asChild>
          <Link to="/overview">
            <LayoutDashboard /> Open web workspace
          </Link>
        </Button>
        <Button variant="outline" size="touch" className="w-full justify-start">
          <HelpCircle /> Help & support
        </Button>
        <Button variant="ghost" size="touch" className="w-full justify-start text-danger" onClick={() => void signOut()}>
          <LogOut /> Sign out
        </Button>
      </div>
    </>
  );
}
