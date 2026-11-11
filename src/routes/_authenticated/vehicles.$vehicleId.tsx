import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Pencil } from "lucide-react";
import { useState } from "react";

import { AppShell } from "@/components/fleet/AppShell";
import { useMe } from "@/components/fleet/facility-scope";
import { PageHeader, Panel } from "@/components/fleet/PageHeader";
import { EmptyState, ErrorState, LoadingRows } from "@/components/fleet/States";
import { StatusBadge } from "@/components/fleet/StatusBadge";
import { VehicleFormDialog } from "@/components/fleet/vehicles/VehicleFormDialog";
import { Button } from "@/components/ui/button";
import { canEditVehicles } from "@/lib/access";
import { MAINTENANCE_STATUS, MOVEMENT_TYPE, OPERATIONAL_STATUS } from "@/lib/domain";
import { formatDateTime } from "@/lib/format";
import { FIELD_LABEL, type VehicleField } from "@/lib/vehicles";
import { vehicleDetailQueryOptions, type VehicleDetail } from "@/lib/vehicles.queries";

export const Route = createFileRoute("/_authenticated/vehicles/$vehicleId")({
  head: () => ({
    meta: [
      { title: "Vehicle profile — Fleetwize" },
      { name: "description", content: "Vehicle identity, owner, custodian, movement and maintenance history." },
      { property: "og:title", content: "Vehicle profile — Fleetwize" },
      { property: "og:description", content: "Everything recorded about one vehicle." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VehicleProfilePage,
});

function VehicleProfilePage() {
  const { vehicleId } = Route.useParams();
  const detail = useQuery(vehicleDetailQueryOptions(vehicleId));
  return (
    <AppShell>
      <Link to="/vehicles" search={{ q: undefined }} className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
        <ArrowLeft className="size-4" /> Vehicles
      </Link>
      {detail.isPending ? (
        <Panel>
          <LoadingRows rows={5} />
        </Panel>
      ) : detail.isError ? (
        <Panel>
          <ErrorState onRetry={() => void detail.refetch()} />
        </Panel>
      ) : !detail.data ? (
        <Panel>
          <EmptyState title="Vehicle not found" description="It may be at a facility outside your access." />
        </Panel>
      ) : (
        <Profile detail={detail.data} />
      )}
    </AppShell>
  );
}

const SHOWN: VehicleField[] = ["vin", "make", "model", "year", "category", "colour", "fuel_type", "classification", "odometer_km", "registration_expiry", "insurance_expiry", "notes"];

function Profile({ detail }: { detail: VehicleDetail }) {
  const me = useMe();
  const { vehicle: v, movements, workOrders, audit } = detail;
  const [editOpen, setEditOpen] = useState(false);
  return (
    <>
      <PageHeader
        eyebrow={`${v.internalRef} · ${v.facilityName}`}
        title={v.form.registration_number}
        description={`${v.form.make} ${v.form.model}${v.form.year ? ` · ${v.form.year}` : ""}`}
        actions={
          <>
            <StatusBadge {...OPERATIONAL_STATUS[v.status]} />
            {canEditVehicles(me, v.facilityId) && (
              <Button variant="outline" onClick={() => setEditOpen(true)}>
                <Pencil /> Edit details
              </Button>
            )}
          </>
        }
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Legal owner">
          <p className="px-5 py-4 font-medium">{v.legalOwner}</p>
        </Panel>
        <Panel title="Current custodian (temporary)">
          <p className="px-5 py-4">{v.custodianName ? `${v.custodianName}${v.custodianPhone ? ` · ${v.custodianPhone}` : ""}` : <span className="text-muted-foreground">Nobody — not handed over</span>}</p>
        </Panel>
      </div>
      <Panel title="Details">
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 p-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {SHOWN.map((f) => (
            <div key={f}>
              <dt className="text-muted-foreground">{FIELD_LABEL[f]}</dt>
              <dd className="font-medium">{v.form[f] || "—"}</dd>
            </div>
          ))}
        </dl>
      </Panel>
      <Panel title="Movement history">
        {movements.length === 0 ? (
          <EmptyState title="No movements recorded" />
        ) : (
          <ol className="divide-y">
            {movements.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                <span className="flex items-center gap-2">
                  <StatusBadge {...MOVEMENT_TYPE[m.type]} /> {m.fromLabel} → {m.toLabel}
                </span>
                <span className="text-xs text-muted-foreground">
                  {m.ref} · {m.actorName} · <span className="tabular">{formatDateTime(m.occurredAt)}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
      </Panel>
      <Panel title="Maintenance">
        {workOrders.length === 0 ? (
          <EmptyState title="No maintenance records" />
        ) : (
          <ul className="divide-y">
            {workOrders.map((w) => (
              <li key={w.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                <span>
                  <span className="font-medium">{w.title}</span> <span className="text-muted-foreground">· {w.ref}</span>
                </span>
                <StatusBadge {...MAINTENANCE_STATUS[w.status]} />
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {audit.length > 0 && (
        <Panel title="Activity">
          <ol className="divide-y">
            {audit.map((a) => (
              <li key={a.id} className="px-5 py-3 text-sm">
                <p className="font-medium">{a.action}</p>
                <p className="text-xs text-muted-foreground">
                  {a.actorName} · <span className="tabular">{formatDateTime(a.createdAt)}</span>
                  {a.reason && <> · Reason: {a.reason}</>}
                </p>
              </li>
            ))}
          </ol>
        </Panel>
      )}
      <VehicleFormDialog mode="edit" open={editOpen} onOpenChange={setEditOpen} vehicle={v} />
    </>
  );
}
