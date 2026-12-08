import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRightLeft, Building2, KeyRound, LogIn, Pencil, ShieldCheck, Undo2, UserRound, Wrench } from "lucide-react";
import { useState, type ReactNode } from "react";

import { AppShell } from "@/components/fleet/AppShell";
import { useMe } from "@/components/fleet/facility-scope";
import { PageHeader, Panel } from "@/components/fleet/PageHeader";
import { EmptyState, ErrorState, LoadingRows } from "@/components/fleet/States";
import { StatusBadge } from "@/components/fleet/StatusBadge";
import { VehicleFormDialog } from "@/components/fleet/vehicles/VehicleFormDialog";
import { MovementActionDialog } from "@/components/fleet/movements/MovementActionDialog";
import { OwnershipTransferDialog, ReversalDialog } from "@/components/fleet/movements/OwnershipAndReversalDialogs";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { canEditVehicles, canSeeFacilityAudit } from "@/lib/access";
import { canReverseTarget, isMovementReversed, movementEligibility, type MovementActionKind, type MovementEligibility } from "@/lib/movements";
import {
  isMaintenanceOpen,
  MAINTENANCE_STATUS,
  MOVEMENT_TYPE,
  OPERATIONAL_STATUS,
  PRIORITY,
  VEHICLE_CLASSIFICATION_LABEL,
  type VehicleClassification,
} from "@/lib/domain";
import { formatDate, formatDateTime } from "@/lib/format";
import { FIELD_LABEL, type VehicleField } from "@/lib/vehicles";
import { vehicleDetailQueryOptions, type VehicleAuditEntry, type VehicleDetail, type VehicleMovement } from "@/lib/vehicles.queries";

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
      <Link
        to="/vehicles"
        search={{ q: undefined }}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
      >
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
          <EmptyState title="Vehicle not found" description="It may have been removed, or it's at a facility outside your access." />
        </Panel>
      ) : (
        <Profile detail={detail.data} />
      )}
    </AppShell>
  );
}

const DETAIL_FIELDS: VehicleField[] = [
  "vin",
  "make",
  "model",
  "year",
  "category",
  "colour",
  "fuel_type",
  "classification",
  "odometer_km",
  "registration_expiry",
  "insurance_expiry",
];

function displayValue(field: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (field === "classification" && typeof value === "string") {
    return VEHICLE_CLASSIFICATION_LABEL[value as VehicleClassification] ?? value;
  }
  if ((field === "registration_expiry" || field === "insurance_expiry") && typeof value === "string") return formatDate(value);
  if (field === "odometer_km" && typeof value === "number") return `${value.toLocaleString("en-GB")} km`;
  if (field === "odometer_km" && typeof value === "string" && /^\d+$/.test(value)) return `${Number(value).toLocaleString("en-GB")} km`;
  return String(value);
}

function fieldLabel(key: string) {
  if (key in FIELD_LABEL) return FIELD_LABEL[key as VehicleField];
  if (key === "facility") return "Facility";
  return key.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

function Profile({ detail }: { detail: VehicleDetail }) {
  const me = useMe();
  const { vehicle: v, movements, workOrders, audit } = detail;
  const [editOpen, setEditOpen] = useState(false);
  const [movementKind, setMovementKind] = useState<MovementActionKind | null>(null);
  const [reversalTarget, setReversalTarget] = useState<VehicleMovement | null>(null);
  const canEdit = canEditVehicles(me, v.facilityId);
  const canAudit = canSeeFacilityAudit(me, v.facilityId);
  const openOrders = workOrders.filter((w) => isMaintenanceOpen(w.status));
  const blocking = openOrders.some((w) => w.blocks);
  const custodyEvents = movements.filter((m) => m.type === "temporary_handover" || m.type === "return");
  const ownershipEvents = movements.filter((m) => m.type === "ownership_transfer");
  const eligibility = movementEligibility({ status: v.status, facilityId: v.facilityId, hasBlockingMaintenance: blocking, actor: me });
  const latest = movements[0];
  const reverseAllowed = latest && canReverseTarget({ movementId: latest.id, movements, facilityId: v.facilityId, actor: me });

  return (
    <>
      <PageHeader
        eyebrow={`${v.internalRef} · ${v.facilityName}`}
        title={v.form.registration_number}
        description={`${v.form.make} ${v.form.model}${v.form.year ? ` · ${v.form.year}` : ""}`}
        actions={
          <>
            <StatusBadge {...OPERATIONAL_STATUS[v.status]} />
            {canEdit && (
              <Button variant="outline" onClick={() => setEditOpen(true)}>
                <Pencil /> Edit details
              </Button>
            )}
          </>
        }
      />

      <MovementActions eligibility={eligibility} onAction={setMovementKind} />
      {reverseAllowed && latest && (
        <Button variant="outline" size="sm" onClick={() => setReversalTarget(latest)}><Undo2 /> Reverse {latest.ref}</Button>
      )}

      <Tabs defaultValue="overview" className="space-y-4">
        <div className="-mx-1 overflow-x-auto px-1">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="movements">Movements ({movements.length})</TabsTrigger>
            <TabsTrigger value="maintenance">Maintenance ({workOrders.length})</TabsTrigger>
            <TabsTrigger value="custody">Ownership &amp; custody</TabsTrigger>
            {canAudit && <TabsTrigger value="activity">Activity</TabsTrigger>}
          </TabsList>
        </div>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard icon={ShieldCheck} label="Legal owner" value={v.legalOwner} note="Changes only by permanent ownership transfer" />
            <SummaryCard
              icon={UserRound}
              label="Temporary custodian"
              value={v.custodianName ?? "Nobody"}
              note={v.custodianName ? (v.custodianPhone ?? "Holding it temporarily") : "Not handed over"}
            />
            <SummaryCard icon={Building2} label="Facility" value={v.facilityName} note={v.facilityCode} />
            <SummaryCard
              icon={Wrench}
              label="Open maintenance"
              value={openOrders.length === 0 ? "None" : `${openOrders.length} open`}
              note={blocking ? "Blocks temporary handover" : openOrders.length ? "Doesn't block handover" : "Nothing outstanding"}
              tone={blocking ? "danger" : undefined}
            />
          </div>
          <Panel title="Details">
            <dl className="grid grid-cols-1 gap-x-6 gap-y-4 p-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {DETAIL_FIELDS.map((f) => (
                <div key={f}>
                  <dt className="text-muted-foreground">{FIELD_LABEL[f]}</dt>
                  <dd className={`font-medium ${f === "vin" ? "font-mono" : ""}`}>{displayValue(f, v.form[f])}</dd>
                </div>
              ))}
              <div>
                <dt className="text-muted-foreground">Registered in Fleetwize</dt>
                <dd className="tabular font-medium">{formatDateTime(v.createdAt)}</dd>
              </div>
              {v.form.notes && (
                <div className="sm:col-span-2 lg:col-span-3">
                  <dt className="text-muted-foreground">Notes</dt>
                  <dd className="whitespace-pre-wrap">{v.form.notes}</dd>
                </div>
              )}
            </dl>
          </Panel>
          <Panel title="Latest movement">
            {movements[0] ? (
              <MovementList items={movements.slice(0, 1)} />
            ) : (
              <EmptyState title="No movements yet" description="Check the vehicle in once it arrives at the facility." />
            )}
          </Panel>
        </TabsContent>

        <TabsContent value="movements">
          <Panel title="Movement history">
            {movements.length === 0 ? (
              <EmptyState title="No movements recorded" description="Check-ins, handovers, returns and transfers will appear here." />
            ) : (
              <MovementList items={movements} />
            )}
          </Panel>
        </TabsContent>

        <TabsContent value="maintenance">
          <Panel title="Maintenance records">
            {workOrders.length === 0 ? (
              <EmptyState icon={Wrench} title="No maintenance records" />
            ) : (
              <ul className="divide-y">
                {workOrders.map((w) => (
                  <li key={w.id} className="flex flex-col gap-2 px-5 py-3.5 text-sm sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="font-medium">{w.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {w.ref} · {w.category}
                        {w.vendor && <> · {w.vendor}</>} · Reported <span className="tabular">{formatDate(w.reportedAt)}</span>
                        {w.dueDate && isMaintenanceOpen(w.status) && (
                          <>
                            {" "}
                            · Due <span className="tabular">{formatDate(w.dueDate)}</span>
                          </>
                        )}
                        {w.completedAt && (
                          <>
                            {" "}
                            · Completed <span className="tabular">{formatDate(w.completedAt)}</span>
                          </>
                        )}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {w.blocks && isMaintenanceOpen(w.status) && (
                        <span className="text-xs font-medium text-danger">Blocks handover</span>
                      )}
                      <StatusBadge {...PRIORITY[w.priority]} />
                      <StatusBadge {...MAINTENANCE_STATUS[w.status]} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </TabsContent>

        <TabsContent value="custody" className="space-y-6">
          <p className="max-w-3xl text-sm text-muted-foreground">
            Legal ownership and temporary custody are separate. A temporary handover never changes the legal owner; only a
            permanent ownership transfer, authorised by a Vehicle Manager or System Admin, does.
          </p>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Panel title="Legal ownership">
              <div className="border-b px-5 py-4">
                <p className="text-xs text-muted-foreground">Current legal owner</p>
                <p className="mt-0.5 font-semibold">{v.legalOwner}</p>
              </div>
              {ownershipEvents.length === 0 ? (
                <p className="px-5 py-4 text-sm text-muted-foreground">No permanent ownership transfers recorded.</p>
              ) : (
                <ol className="divide-y">
                  {ownershipEvents.map((m) => (
                    <li key={m.id} className="px-5 py-3 text-sm">
                      <p className="font-medium">
                        {m.previousOwner ?? "—"} → {m.newOwner ?? "—"}
                      </p>
                      {isMovementReversed(m.id, movements) && <StatusBadge label="Reversed" tone="danger" />}
                      <p className="text-xs text-muted-foreground">
                        {m.ref} · authorised by {m.actorName} · <span className="tabular">{formatDateTime(m.occurredAt)}</span>
                        {m.reason && <> · {m.reason}</>}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </Panel>
            <Panel title="Temporary custody">
              <div className="border-b px-5 py-4">
                <p className="text-xs text-muted-foreground">Current custodian</p>
                <p className="mt-0.5 font-semibold">
                  {v.custodianName ?? <span className="font-normal text-muted-foreground">Nobody — vehicle is not handed over</span>}
                </p>
                {v.custodianPhone && <p className="text-sm text-muted-foreground">{v.custodianPhone}</p>}
              </div>
              {custodyEvents.length === 0 ? (
                <p className="px-5 py-4 text-sm text-muted-foreground">No handovers or returns recorded.</p>
              ) : (
                <MovementList items={custodyEvents} />
              )}
            </Panel>
          </div>
        </TabsContent>

        {canAudit && (
          <TabsContent value="activity">
            <Panel title="Activity history">
              {audit.length === 0 ? (
                <EmptyState title="No activity recorded" />
              ) : (
                <ol className="divide-y">
                  {audit.map((a) => (
                    <AuditItem key={a.id} entry={a} />
                  ))}
                </ol>
              )}
            </Panel>
          </TabsContent>
        )}
      </Tabs>

      {canEdit && <VehicleFormDialog mode="edit" open={editOpen} onOpenChange={setEditOpen} vehicle={v} />}
      <MovementActionDialog kind={movementKind === "ownership_transfer" ? null : movementKind} open={movementKind !== null && movementKind !== "ownership_transfer"} onOpenChange={(open) => { if (!open) setMovementKind(null); }} vehicle={v} />
      <OwnershipTransferDialog open={movementKind === "ownership_transfer"} onOpenChange={(open) => { if (!open) setMovementKind(null); }} vehicle={v} />
      <ReversalDialog movement={reversalTarget} open={reversalTarget !== null} onOpenChange={(open) => { if (!open) setReversalTarget(null); }} vehicle={v} />
    </>
  );
}

function MovementActions({ eligibility: e, onAction }: { eligibility: MovementEligibility; onAction: (kind: MovementActionKind) => void }) {
  const actions: { kind: MovementActionKind; label: string; icon: typeof LogIn; show: boolean }[] = [
    { kind: "check_in", label: "Check in", icon: LogIn, show: e.checkIn },
    { kind: "temporary_handover", label: "Temporary handover", icon: KeyRound, show: e.temporaryHandover.allowed },
    { kind: "return", label: "Return to facility", icon: LogIn, show: e.returnVehicle },
    { kind: "facility_transfer", label: "Facility transfer", icon: Building2, show: e.facilityTransfer },
    { kind: "ownership_transfer", label: "Permanent ownership transfer", icon: ArrowRightLeft, show: e.ownershipTransfer },
  ];
  return (
    <div className="flex flex-wrap gap-2">
      {actions
        .filter((a) => a.show)
        .map(({ kind, label, icon: Icon }) => (
          <Button key={kind} variant="secondary" size="sm" onClick={() => onAction(kind)}><Icon /> {label}</Button>
        ))}
      {e.temporaryHandover.blockedByMaintenance && <Tooltip><TooltipTrigger asChild><span><Button variant="secondary" size="sm" disabled><KeyRound /> Temporary handover blocked</Button></span></TooltipTrigger><TooltipContent>Open blocking maintenance must be resolved first</TooltipContent></Tooltip>}
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  note,
  tone,
}: {
  icon: typeof LogIn;
  label: string;
  value: string;
  note?: string | undefined;
  tone?: "danger" | undefined;
}) {
  return (
    <div className="surface-card flex gap-3 p-4">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        <Icon className="size-4" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="truncate font-semibold">{value}</p>
        {note && <p className={`text-xs ${tone === "danger" ? "font-medium text-danger" : "text-muted-foreground"}`}>{note}</p>}
      </div>
    </div>
  );
}

function MovementList({ items }: { items: VehicleMovement[] }) {
  return (
    <ol className="divide-y">
      {items.map((m) => (
        <li key={m.id} className="flex flex-col gap-1.5 px-5 py-3.5 text-sm sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge {...MOVEMENT_TYPE[m.type]} />
              <span>
                {m.fromLabel} → {m.toLabel}
              </span>
            </div>
            <Details>
              {m.custodianName && <>Custodian: {m.custodianName}</>}
              {m.type === "ownership_transfer" && (m.previousOwner || m.newOwner) && (
                <>
                  Owner: {m.previousOwner ?? "—"} → {m.newOwner ?? "—"}
                </>
              )}
              {m.odometerKm !== null && <>Odometer: {m.odometerKm.toLocaleString("en-GB")} km</>}
              {m.reason && <>Reason: {m.reason}</>}
            </Details>
          </div>
          <p className="shrink-0 text-xs text-muted-foreground">
            {m.ref} · {m.actorName} · <span className="tabular">{formatDateTime(m.occurredAt)}</span>
          </p>
        </li>
      ))}
    </ol>
  );
}

function Details({ children }: { children: ReactNode[] }) {
  const parts = children.filter(Boolean);
  if (parts.length === 0) return null;
  return (
    <p className="text-xs text-muted-foreground">
      {parts.map((p, i) => (
        <span key={i}>
          {i > 0 && " · "}
          {p}
        </span>
      ))}
    </p>
  );
}

function AuditItem({ entry: a }: { entry: VehicleAuditEntry }) {
  const keys = Array.from(new Set([...Object.keys(a.before ?? {}), ...Object.keys(a.after ?? {})]));
  const isEdit = !!a.before && Object.keys(a.before).length > 0;
  return (
    <li className="space-y-2 px-5 py-3.5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium">{a.action}</p>
        {a.outcome !== "success" && (
          <StatusBadge label={a.outcome === "denied" ? "Denied" : "Failed"} tone={a.outcome === "denied" ? "warning" : "danger"} />
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {a.actorName} · <span className="tabular">{formatDateTime(a.createdAt)}</span>
        {a.reason && <> · Reason: {a.reason}</>}
      </p>
      {keys.length > 0 && (
        <dl className="grid gap-1 rounded-lg bg-muted px-3 py-2 text-xs sm:grid-cols-[minmax(9rem,auto)_1fr]">
          {keys.map((k) => (
            <div key={k} className="contents">
              <dt className="text-muted-foreground">{fieldLabel(k)}</dt>
              <dd>
                {isEdit ? (
                  <>
                    <span className="text-muted-foreground line-through">{displayValue(k, a.before?.[k])}</span> →{" "}
                    <span className="font-medium">{displayValue(k, a.after?.[k])}</span>
                  </>
                ) : (
                  <span className="font-medium">{displayValue(k, a.after?.[k])}</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  );
}
