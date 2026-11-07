import { createFileRoute } from "@tanstack/react-router";
import { Search, Truck } from "lucide-react";
import { useMemo, useState } from "react";

import { FieldShell } from "@/components/fleet/FieldShell";
import { useFacilityScope } from "@/components/fleet/facility-scope";
import { EmptyState } from "@/components/fleet/States";
import { StatusBadge } from "@/components/fleet/StatusBadge";
import { Input } from "@/components/ui/input";
import { OPERATIONAL_STATUS } from "@/lib/domain";
import { facilityName, SAMPLE_VEHICLES } from "@/lib/sample-data";

export const Route = createFileRoute("/_authenticated/field/vehicles")({
  head: () => ({
    meta: [
      { title: "Find vehicle — Fleetwize" },
      { name: "description", content: "Search vehicles at your assigned facility." },
      { property: "og:title", content: "Find vehicle — Fleetwize" },
      { property: "og:description", content: "Search by registration or VIN." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FieldVehicles,
});

function FieldVehicles() {
  const { scope, facilities } = useFacilityScope();
  const facilityId = scope === "all" ? (facilities[0]?.id ?? "") : scope;
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return SAMPLE_VEHICLES.filter((v) => v.facilityId === facilityId).filter(
      (v) => !n || [v.registration, v.vin, v.make, v.model].some((s) => s.toLowerCase().includes(n)),
    );
  }, [q, facilityId]);

  return (
    <FieldShell title="Find vehicle">
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
        <Input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Registration or VIN"
          className="h-14 rounded-xl pl-12 text-base"
          aria-label="Search vehicles"
        />
      </div>
      <p className="text-xs text-muted-foreground">Showing vehicles at {facilityName(facilityId)} only.</p>

      {rows.length === 0 ? (
        <EmptyState icon={Truck} title="No vehicle found" description="Check the registration, or register a new vehicle during check-in." />
      ) : (
        <ul className="space-y-2.5">
          {rows.map((v) => (
            <li key={v.id} className="rounded-xl border bg-card p-4 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-base font-semibold">{v.registration}</p>
                  <p className="text-sm text-muted-foreground">
                    {v.make} {v.model} · {v.year}
                  </p>
                </div>
                <StatusBadge {...OPERATIONAL_STATUS[v.status]} />
              </div>
              {v.custodian && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Custodian: <span className="font-medium text-foreground">{v.custodian}</span> · Owner: {v.legalOwner}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </FieldShell>
  );
}
