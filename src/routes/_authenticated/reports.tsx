import { createFileRoute } from "@tanstack/react-router";
import { ArrowLeftRight, FileBarChart, Truck, Wrench } from "lucide-react";
import { useState } from "react";

import { AppShell } from "@/components/fleet/AppShell";
import { PageHeader, Panel } from "@/components/fleet/PageHeader";
import { EmptyState } from "@/components/fleet/States";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/reports")({
  head: () => ({
    meta: [
      { title: "Reports — Fleetwize" },
      { name: "description", content: "Facility-scoped vehicle, movement and maintenance reports with CSV export." },
      { property: "og:title", content: "Reports — Fleetwize" },
      { property: "og:description", content: "Operational reports that reconcile with the underlying records." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Reports,
});

const CATEGORIES = [
  { id: "vehicles", label: "Vehicle status", desc: "Vehicles by facility and operational status", icon: Truck },
  { id: "movements", label: "Movements", desc: "Check-ins, handovers, returns and transfers over a period", icon: ArrowLeftRight },
  { id: "maintenance", label: "Maintenance", desc: "Work orders by status, priority and age", icon: Wrench },
];

function Reports() {
  const [active, setActive] = useState("vehicles");
  return (
    <AppShell>
      <PageHeader
        eyebrow="Insights"
        title="Reports"
        description="Only metrics with agreed definitions are shown. Totals respect your facility scope."
      />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {CATEGORIES.map(({ id, label, desc, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActive(id)}
            className={cn(
              "surface-card flex items-start gap-3 p-5 text-left transition-shadow hover:shadow-raised",
              active === id && "ring-2 ring-primary",
            )}
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <Icon className="size-5" />
            </span>
            <span>
              <span className="block font-semibold">{label}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">{desc}</span>
            </span>
          </button>
        ))}
      </div>
      <Panel title="Preview">
        <EmptyState
          icon={FileBarChart}
          title="Reports connect to live records in Milestone 8"
          description="Date range, facility filters and CSV export will be available here."
        />
      </Panel>
    </AppShell>
  );
}
