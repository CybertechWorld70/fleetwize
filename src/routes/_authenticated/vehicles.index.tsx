import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronRight, Plus, Search, Truck } from "lucide-react";
import { useMemo, useState } from "react";

import { AppShell } from "@/components/fleet/AppShell";
import { useFacilityScope, useMe } from "@/components/fleet/facility-scope";
import { PageHeader, Panel } from "@/components/fleet/PageHeader";
import { EmptyState, ErrorState, LoadingRows } from "@/components/fleet/States";
import { StatusBadge } from "@/components/fleet/StatusBadge";
import { VehicleFormDialog } from "@/components/fleet/vehicles/VehicleFormDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { canEditVehicles } from "@/lib/access";
import { MAINTENANCE_STATUS, OPERATIONAL_STATUS, OPERATIONAL_STATUSES, type OperationalStatus } from "@/lib/domain";
import { formatDateTime } from "@/lib/format";
import { normalizeVin, registrationKey } from "@/lib/vehicles";
import { vehiclesQueryOptions } from "@/lib/vehicles.queries";

export const Route = createFileRoute("/_authenticated/vehicles/")({
  validateSearch: (search: Record<string, unknown>): { q?: string | undefined } => {
    const q = search["q"];
    return { q: typeof q === "string" && q ? q : undefined };
  },
  head: () => ({
    meta: [
      { title: "Vehicles — Fleetwize" },
      { name: "description", content: "Searchable vehicle register with facility, status, custody and maintenance." },
      { property: "og:title", content: "Vehicles — Fleetwize" },
      { property: "og:description", content: "The vehicle register across your assigned facilities." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VehiclesPage,
});

function VehiclesPage() {
  return (
    <AppShell>
      <VehiclesContent />
    </AppShell>
  );
}

function VehiclesContent() {
  const me = useMe();
  const navigate = useNavigate();
  const { q: initialQ } = Route.useSearch();
  const { inScope, scope, setScope, facilities, scopeLabel } = useFacilityScope();
  const vehicles = useQuery(vehiclesQueryOptions);
  const [q, setQ] = useState(initialQ ?? "");
  const [status, setStatus] = useState<"all" | OperationalStatus>("all");
  const [maint, setMaint] = useState<"all" | "open" | "blocking" | "none">("all");
  const [addOpen, setAddOpen] = useState(false);

  const canAdd = facilities.some((f) => canEditVehicles(me, f.id));
  const inScopeAll = useMemo(() => (vehicles.data ?? []).filter((v) => inScope(v.facilityId)), [vehicles.data, inScope]);

  const rows = useMemo(() => {
    const text = q.trim().toLowerCase();
    const regNeedle = registrationKey(q);
    const vinNeedle = normalizeVin(q);
    return inScopeAll
      .filter((v) => status === "all" || v.status === status)
      .filter((v) => {
        const m = v.openMaintenance;
        if (maint === "open") return !!m;
        if (maint === "blocking") return !!m?.blocks;
        if (maint === "none") return !m;
        return true;
      })
      .filter(
        (v) =>
          !text ||
          // Registration matches ignore spaces, dashes and case — same rule as the duplicate check.
          (regNeedle.length > 0 && registrationKey(v.registration).includes(regNeedle)) ||
          (vinNeedle.length > 0 && (v.vin ?? "").includes(vinNeedle)) ||
          [v.make, v.model, `${v.make} ${v.model}`, v.internalRef, v.legalOwner, v.custodian ?? ""].some((s) =>
            s.toLowerCase().includes(text),
          ),
      );
  }, [inScopeAll, q, status, maint]);

  const filtersActive = q.trim() !== "" || status !== "all" || maint !== "all";
  const clearFilters = () => {
    setQ("");
    setStatus("all");
    setMaint("all");
  };

  return (
    <>
      <PageHeader
        eyebrow="Register"
        title="Vehicles"
        description="Every registered vehicle within your facility scope. Legal owner and temporary custodian are tracked separately."
        actions={
          canAdd ? (
            <Button onClick={() => setAddOpen(true)}>
              <Plus /> Add vehicle
            </Button>
          ) : undefined
        }
      />

      <Panel>
        <div className="flex flex-col gap-3 border-b p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search registration, VIN, make, model, owner or custodian"
              className="pl-9"
              aria-label="Search vehicles"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:flex">
            <Select value={scope} onValueChange={setScope}>
              <SelectTrigger className="lg:w-[190px]" aria-label="Facility">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{me.isSystemAdmin ? "All facilities" : "All assigned facilities"}</SelectItem>
                {facilities.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
              <SelectTrigger className="lg:w-[200px]" aria-label="Operational status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any operational status</SelectItem>
                {OPERATIONAL_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {OPERATIONAL_STATUS[s].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={maint} onValueChange={(v) => setMaint(v as typeof maint)}>
              <SelectTrigger className="lg:w-[200px]" aria-label="Maintenance">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any maintenance</SelectItem>
                <SelectItem value="open">Open maintenance</SelectItem>
                <SelectItem value="blocking">Blocks handover</SelectItem>
                <SelectItem value="none">No open maintenance</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {vehicles.isPending ? (
          <LoadingRows rows={6} />
        ) : vehicles.isError ? (
          <ErrorState onRetry={() => void vehicles.refetch()} />
        ) : inScopeAll.length === 0 ? (
          <EmptyState
            icon={Truck}
            title={`No vehicles registered in ${scopeLabel.toLowerCase().startsWith("all") ? "your facilities" : scopeLabel} yet`}
            description={
              canAdd
                ? "Add the first vehicle. Duplicate registration numbers and VINs are caught before saving."
                : "A Vehicle Admin or Vehicle Manager registers vehicles. They'll appear here once added."
            }
            action={
              canAdd && (
                <Button size="sm" onClick={() => setAddOpen(true)}>
                  <Plus /> Add vehicle
                </Button>
              )
            }
          />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No vehicles match"
            description="Try a different search or clear the filters."
            action={
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Vehicle</TableHead>
                <TableHead className="hidden md:table-cell">Make / model</TableHead>
                <TableHead className="hidden lg:table-cell">Facility</TableHead>
                <TableHead>Operational status</TableHead>
                <TableHead className="hidden sm:table-cell">Maintenance</TableHead>
                <TableHead className="hidden xl:table-cell">Temporary custodian</TableHead>
                <TableHead className="hidden lg:table-cell">Last movement</TableHead>
                <TableHead className="w-10 pr-5">
                  <span className="sr-only">Open</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((v) => (
                <TableRow
                  key={v.id}
                  className="cursor-pointer"
                  onClick={() => void navigate({ to: "/vehicles/$vehicleId", params: { vehicleId: v.id } })}
                >
                  <TableCell className="pl-5">
                    <Link
                      to="/vehicles/$vehicleId"
                      params={{ vehicleId: v.id }}
                      className="font-semibold text-foreground hover:underline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {v.registration}
                    </Link>
                    <p className="font-mono text-[0.6875rem] text-muted-foreground">{v.vin ?? v.internalRef}</p>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {v.make} {v.model}
                    {v.year && <span className="text-muted-foreground"> · {v.year}</span>}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">{v.facilityName}</TableCell>
                  <TableCell>
                    <StatusBadge {...OPERATIONAL_STATUS[v.status]} />
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    {v.openMaintenance ? (
                      <div className="flex flex-col items-start gap-1">
                        <StatusBadge {...MAINTENANCE_STATUS[v.openMaintenance.status]} />
                        {v.openMaintenance.blocks && (
                          <span className="text-[0.6875rem] font-medium text-danger">Blocks handover</span>
                        )}
                      </div>
                    ) : (
                      <span className="text-muted-foreground">None open</span>
                    )}
                  </TableCell>
                  <TableCell className="hidden xl:table-cell">
                    {v.custodian ?? <span className="text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell className="tabular hidden text-muted-foreground lg:table-cell">
                    {formatDateTime(v.lastMovementAt)}
                  </TableCell>
                  <TableCell className="pr-5 text-muted-foreground">
                    <ChevronRight className="size-4" aria-hidden />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {!vehicles.isPending && !vehicles.isError && inScopeAll.length > 0 && (
          <div className="flex items-center justify-between gap-3 border-t px-5 py-3 text-xs text-muted-foreground">
            <span>
              Showing {rows.length} of {inScopeAll.length} vehicles in {scopeLabel}
            </span>
            {filtersActive && (
              <button type="button" className="font-medium text-primary hover:underline" onClick={clearFilters}>
                Clear filters
              </button>
            )}
          </div>
        )}
      </Panel>

      {canAdd && (
        <VehicleFormDialog
          mode="create"
          open={addOpen}
          onOpenChange={setAddOpen}
          defaultFacilityId={scope === "all" ? undefined : scope}
        />
      )}
    </>
  );
}
