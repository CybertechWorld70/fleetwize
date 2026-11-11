import { createFileRoute } from "@tanstack/react-router";
import { MoreHorizontal, Plus, Search, Truck } from "lucide-react";
import { useMemo, useState } from "react";

import { AppShell } from "@/components/fleet/AppShell";
import { useFacilityScope } from "@/components/fleet/facility-scope";
import { PageHeader, Panel } from "@/components/fleet/PageHeader";
import { SampleDataNotice } from "@/components/fleet/SampleDataNotice";
import { EmptyState } from "@/components/fleet/States";
import { StatusBadge } from "@/components/fleet/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  isMaintenanceOpen,
  MAINTENANCE_STATUS,
  OPERATIONAL_STATUS,
  OPERATIONAL_STATUSES,
  type OperationalStatus,
} from "@/lib/domain";
import { formatDateTime } from "@/lib/format";
import { facilityName, SAMPLE_MAINTENANCE, SAMPLE_VEHICLES } from "@/lib/sample-data";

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
  component: Vehicles,
});

function Vehicles() {
  const { q: initialQ } = Route.useSearch();
  const { inScope, scope, setScope, facilities } = useFacilityScope();
  const [q, setQ] = useState(initialQ ?? "");
  const [status, setStatus] = useState<"all" | OperationalStatus>("all");
  const [maint, setMaint] = useState<"all" | "open" | "none">("all");

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return SAMPLE_VEHICLES.filter((v) => inScope(v.facilityId))
      .filter((v) => status === "all" || v.status === status)
      .map((v) => ({
        v,
        openWo: SAMPLE_MAINTENANCE.find((m) => m.vehicleId === v.id && isMaintenanceOpen(m.status)),
      }))
      .filter(({ openWo }) => maint === "all" || (maint === "open" ? !!openWo : !openWo))
      .filter(
        ({ v }) =>
          !needle ||
          [v.registration, v.vin, v.make, v.model, v.id].some((s) => s.toLowerCase().includes(needle)),
      );
  }, [q, status, maint, inScope]);

  return (
    <AppShell>
      <PageHeader
        eyebrow="Register"
        title="Vehicles"
        description="Every registered vehicle within your facility scope. Legal owner and temporary custodian are tracked separately."
        actions={
          <Tooltip>
            <TooltipTrigger asChild>
              <span>
                <Button disabled>
                  <Plus /> Add vehicle
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent>Adding vehicles with duplicate checks arrives in Milestone 4</TooltipContent>
          </Tooltip>
        }
      />
      <SampleDataNotice milestone="Milestone 4" />

      <Panel>
        <div className="flex flex-col gap-3 border-b p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search registration, VIN, make or model"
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
                <SelectItem value="all">All assigned facilities</SelectItem>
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
              <SelectTrigger className="lg:w-[190px]" aria-label="Maintenance status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any maintenance</SelectItem>
                <SelectItem value="open">Open maintenance</SelectItem>
                <SelectItem value="none">No open maintenance</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            icon={Truck}
            title="No vehicles match"
            description="Try a different search or clear the filters."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setQ("");
                  setStatus("all");
                  setMaint("all");
                }}
              >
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
                <TableHead className="hidden xl:table-cell">Custodian</TableHead>
                <TableHead className="hidden lg:table-cell">Last movement</TableHead>
                <TableHead className="w-10 pr-5" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(({ v, openWo }) => (
                <TableRow key={v.id} className="cursor-pointer">
                  <TableCell className="pl-5">
                    <p className="font-semibold">{v.registration}</p>
                    <p className="font-mono text-[0.6875rem] text-muted-foreground">{v.vin}</p>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {v.make} {v.model} <span className="text-muted-foreground">· {v.year}</span>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">{facilityName(v.facilityId)}</TableCell>
                  <TableCell>
                    <StatusBadge {...OPERATIONAL_STATUS[v.status]} />
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    {openWo ? (
                      <StatusBadge {...MAINTENANCE_STATUS[openWo.status]} />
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
                  <TableCell className="pr-5">
                    <Button variant="ghost" size="icon" aria-label={`Actions for ${v.registration}`}>
                      <MoreHorizontal />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        <div className="border-t px-5 py-3 text-xs text-muted-foreground">
          Showing {rows.length} of {SAMPLE_VEHICLES.filter((v) => inScope(v.facilityId)).length} vehicles in scope
        </div>
      </Panel>
    </AppShell>
  );
}
