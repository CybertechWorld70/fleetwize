import { createFileRoute, Link } from "@tanstack/react-router";
import { Building2, HelpCircle, LayoutDashboard, LogOut } from "lucide-react";

import { FieldShell } from "@/components/fleet/FieldShell";
import { useFacilityScope } from "@/components/fleet/facility-scope";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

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
  const { scope, setScope, facilities } = useFacilityScope();
  const value = scope === "all" ? (facilities[0]?.id ?? "") : scope;

  return (
    <FieldShell title="Profile">
      <div className="flex items-center gap-4 rounded-xl border bg-card p-4">
        <Avatar className="size-14">
          <AvatarFallback className="bg-accent text-base font-semibold text-accent-foreground">IO</AvatarFallback>
        </Avatar>
        <div>
          <p className="text-base font-semibold">Ifeoma Obi</p>
          <p className="text-sm text-muted-foreground">Vehicle Analyst</p>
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
          <Link to="/">
            <LayoutDashboard /> Open web workspace
          </Link>
        </Button>
        <Button variant="outline" size="touch" className="w-full justify-start">
          <HelpCircle /> Help & support
        </Button>
        <Button variant="ghost" size="touch" className="w-full justify-start text-danger" disabled>
          <LogOut /> Sign out
        </Button>
      </div>
    </FieldShell>
  );
}
