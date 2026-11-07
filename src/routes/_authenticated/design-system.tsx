import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";

import { AppShell } from "@/components/fleet/AppShell";
import { PageHeader, Panel } from "@/components/fleet/PageHeader";
import { EmptyState, ErrorState, LoadingRows, PermissionDenied } from "@/components/fleet/States";
import { StatusBadge } from "@/components/fleet/StatusBadge";
import { FullLogo, Wordmark } from "@/components/fleet/Wordmark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  MAINTENANCE_STATUS,
  MAINTENANCE_STATUSES,
  MOVEMENT_TYPE,
  MOVEMENT_TYPES,
  OPERATIONAL_STATUS,
  OPERATIONAL_STATUSES,
  PRIORITIES,
  PRIORITY,
  SYNC_STATE,
  SYNC_STATES,
} from "@/lib/domain";

export const Route = createFileRoute("/_authenticated/design-system")({
  head: () => ({
    meta: [
      { title: "Design system — Fleetwize" },
      { name: "description", content: "Fleetwize foundations: colour, typography, components and states." },
      { property: "og:title", content: "Design system — Fleetwize" },
      { property: "og:description", content: "Phase 2 design tokens and components." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DesignSystem,
});

const SWATCHES = [
  { name: "Brand navy", cls: "bg-brand", hex: "#142B4A" },
  { name: "Action blue", cls: "bg-primary", hex: "#2563EB" },
  { name: "Brand teal", cls: "bg-brand-teal", hex: "#04D09D" },
  { name: "Canvas", cls: "bg-background border", hex: "#F5F7FA" },
  { name: "Surface", cls: "bg-card border", hex: "#FFFFFF" },
  { name: "Text", cls: "bg-foreground", hex: "#172033" },
  { name: "Secondary text", cls: "bg-muted-foreground", hex: "#64748B" },
  { name: "Border", cls: "bg-border", hex: "#E2E8F0" },
  { name: "Success", cls: "bg-success", hex: "#15803D" },
  { name: "Warning", cls: "bg-warning", hex: "#B45309" },
  { name: "Danger", cls: "bg-danger", hex: "#B91C1C" },
  { name: "Info", cls: "bg-info", hex: "#1D4ED8" },
];

function DesignSystem() {
  return (
    <AppShell>
      <PageHeader eyebrow="Foundations" title="Design system" description="Phase 2 tokens and components. Every screen draws from these." />

      <Panel title="Brand">
        <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
          <div className="flex items-center justify-center rounded-lg border bg-card p-8">
            <FullLogo className="w-72" />
          </div>
          <div className="flex items-center justify-center rounded-lg bg-brand p-8">
            <Wordmark inverted className="scale-150" />
          </div>
        </div>
        <p className="px-5 pb-5 text-xs text-muted-foreground">
          Full logo on light surfaces. On navy surfaces use the app icon with the light wordmark.
        </p>
      </Panel>

      <Panel title="Colour">
        <div className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-4 lg:grid-cols-6">
          {SWATCHES.map((s) => (
            <div key={s.name}>
              <div className={`h-16 rounded-lg ${s.cls}`} />
              <p className="mt-2 text-sm font-medium">{s.name}</p>
              <p className="font-mono text-xs text-muted-foreground">{s.hex}</p>
            </div>
          ))}
        </div>
      </Panel>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Typography · Inter">
          <div className="space-y-3 p-5">
            <p className="type-page-title">Page title · 26 / semibold</p>
            <p className="type-section-title">Section title · 16 / semibold</p>
            <p>Body · 14 / regular. Calm, operational and precise.</p>
            <p className="text-xs text-muted-foreground">Metadata · 12 / slate</p>
            <p className="type-eyebrow text-muted-foreground">Eyebrow label</p>
            <p className="type-metric">1,284</p>
          </div>
        </Panel>
        <Panel title="Buttons & fields">
          <div className="space-y-4 p-5">
            <div className="flex flex-wrap gap-2">
              <Button>
                <Plus /> Primary action
              </Button>
              <Button variant="outline">Secondary</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive">Destructive</Button>
              <Button variant="brand">Brand</Button>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ds-reg">
                Registration number <span className="text-danger">*</span>
              </Label>
              <Input id="ds-reg" placeholder="e.g. LND-482-KA" aria-invalid />
              <p className="text-xs text-danger">This registration already exists at Lagos Central.</p>
            </div>
          </div>
        </Panel>
      </div>

      <Panel title="Status vocabulary">
        <div className="grid grid-cols-1 gap-5 p-5 md:grid-cols-2">
          <BadgeRow title="Vehicle operational status" items={OPERATIONAL_STATUSES.map((s) => OPERATIONAL_STATUS[s])} />
          <BadgeRow title="Movement events" items={MOVEMENT_TYPES.map((s) => MOVEMENT_TYPE[s])} />
          <BadgeRow title="Maintenance lifecycle" items={MAINTENANCE_STATUSES.map((s) => MAINTENANCE_STATUS[s])} />
          <BadgeRow title="Priority (provisional)" items={PRIORITIES.map((s) => PRIORITY[s])} />
          <BadgeRow title="Offline sync" items={SYNC_STATES.map((s) => SYNC_STATE[s])} />
        </div>
      </Panel>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
        <Panel title="Loading">
          <LoadingRows rows={3} />
        </Panel>
        <Panel title="Empty">
          <EmptyState title="No vehicles yet" description="Register the first vehicle during check-in." />
        </Panel>
        <Panel title="Permission denied">
          <PermissionDenied what="ownership transfers" />
        </Panel>
        <Panel title="Error">
          <ErrorState onRetry={() => undefined} />
        </Panel>
      </div>
    </AppShell>
  );
}

function BadgeRow({ title, items }: { title: string; items: { label: string; tone: Parameters<typeof StatusBadge>[0]["tone"] }[] }) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium">{title}</p>
      <div className="flex flex-wrap gap-2">
        {items.map((i) => (
          <StatusBadge key={i.label} tone={i.tone} label={i.label} />
        ))}
      </div>
    </div>
  );
}
