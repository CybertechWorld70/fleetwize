import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDownToLine, ChevronRight, Handshake, Search } from "lucide-react";

import { FieldShell } from "@/components/fleet/FieldShell";
import { useFacilityScope } from "@/components/fleet/facility-scope";
import { StatusBadge } from "@/components/fleet/StatusBadge";
import { MOVEMENT_TYPE, SYNC_STATE } from "@/lib/domain";
import { formatDateTime } from "@/lib/format";
import { SAMPLE_DRAFTS, SAMPLE_MOVEMENTS, vehicleById } from "@/lib/sample-data";

export const Route = createFileRoute("/_authenticated/field/")({
  head: () => ({
    meta: [
      { title: "Field home — Fleetwize" },
      { name: "description", content: "Find a vehicle, check it in or record a temporary handover." },
      { property: "og:title", content: "Field home — Fleetwize" },
      { property: "og:description", content: "Phone-first vehicle check-in and handover for analysts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FieldHome,
});

function FieldHome() {
  const { scope, facilities } = useFacilityScope();
  const facilityId = scope === "all" ? facilities[0]?.id : scope;
  const confirmed = SAMPLE_MOVEMENTS.filter((m) => m.facilityId === facilityId).slice(0, 3);
  const local = SAMPLE_DRAFTS.filter((d) => d.state !== "synced");

  return (
    <FieldShell>
      <Link
        to="/field/vehicles"
        className="flex h-14 items-center gap-3 rounded-xl border bg-card px-4 text-muted-foreground shadow-card"
      >
        <Search className="size-5" />
        <span className="text-base">Find vehicle by registration or VIN</span>
      </Link>

      <div className="grid grid-cols-2 gap-3">
        <ActionCard
          icon={ArrowDownToLine}
          title="Check in / Return"
          desc="Vehicle arriving at this facility"
          tone="bg-success-soft text-success"
        />
        <ActionCard
          icon={Handshake}
          title="Temporary handover"
          desc="Custody only — legal owner unchanged"
          tone="bg-info-soft text-info"
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Permanent ownership transfer is a separate, permission-gated action on the vehicle's page.
      </p>

      {local.length > 0 && (
        <section>
          <h2 className="type-eyebrow mb-2 text-muted-foreground">Saved on this phone · not yet confirmed</h2>
          <ul className="divide-y overflow-hidden rounded-xl border border-dashed bg-card">
            {local.map((d) => (
              <li key={d.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{d.vehicleReg}</p>
                  <p className="text-xs text-muted-foreground">
                    {MOVEMENT_TYPE[d.action].label} · saved {formatDateTime(d.createdAt)}
                  </p>
                </div>
                <StatusBadge {...SYNC_STATE[d.state]} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="type-eyebrow text-muted-foreground">Recent confirmed activity</h2>
          <Link to="/field/activity" className="text-xs font-medium text-primary">
            See all
          </Link>
        </div>
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {confirmed.map((m) => (
            <li key={m.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{vehicleById(m.vehicleId)?.registration}</p>
                <p className="text-xs text-muted-foreground">
                  {MOVEMENT_TYPE[m.type].label} · {formatDateTime(m.at)}
                </p>
              </div>
              <ChevronRight className="size-4 text-muted-foreground" />
            </li>
          ))}
        </ul>
      </section>
    </FieldShell>
  );
}

function ActionCard({
  icon: Icon,
  title,
  desc,
  tone,
}: {
  icon: typeof Search;
  title: string;
  desc: string;
  tone: string;
}) {
  return (
    <Link
      to="/field/vehicles"
      className="flex min-h-36 flex-col justify-between rounded-xl border bg-card p-4 shadow-card active:scale-[0.99]"
    >
      <span className={`flex size-11 items-center justify-center rounded-xl ${tone}`}>
        <Icon className="size-5" />
      </span>
      <span>
        <span className="block font-semibold leading-tight">{title}</span>
        <span className="mt-1 block text-xs text-muted-foreground">{desc}</span>
      </span>
    </Link>
  );
}
