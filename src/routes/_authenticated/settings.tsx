import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BookCheck, Palette, Smartphone } from "lucide-react";

import { AppShell } from "@/components/fleet/AppShell";
import { PageHeader, Panel } from "@/components/fleet/PageHeader";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Fleetwize" },
      { name: "description", content: "Workspace settings, design system and decision log." },
      { property: "og:title", content: "Settings — Fleetwize" },
      { property: "og:description", content: "Workspace configuration for Fleetwize." },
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
      <PageHeader eyebrow="Workspace" title="Settings" description="Profile, password and notification settings arrive with sign-in in Milestone 3." />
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
    </AppShell>
  );
}
