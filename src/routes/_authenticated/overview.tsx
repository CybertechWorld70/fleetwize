import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertOctagon, CalendarRange, Download, Plus } from "lucide-react";
import { useMemo, useState } from "react";

import { AppShell } from "@/components/fleet/AppShell";
import { useFacilityScope } from "@/components/fleet/facility-scope";
import { KpiCard } from "@/components/fleet/KpiCard";
import { PageHeader, Panel } from "@/components/fleet/PageHeader";
import { SampleDataNotice } from "@/components/fleet/SampleDataNotice";
import { EmptyState } from "@/components/fleet/States";
import { StatusBadge } from "@/components/fleet/StatusBadge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { isMaintenanceOpen, MAINTENANCE_STATUS, MOVEMENT_TYPE, PRIORITY } from "@/lib/domain";
import { formatDate, formatDateTime } from "@/lib/format";
import {
  facilityName,
  SAMPLE_AUDIT,
  SAMPLE_MAINTENANCE,
  SAMPLE_MOVEMENTS,
  SAMPLE_VEHICLES,
  vehicleById,
} from "@/lib/sample-data";

export const Route = createFileRoute("/_authenticated/overview")({
  head: () => ({
    meta: [
      { title: "Operations overview — Fleetwize" },
      {
        name: "description",
        content: "Live snapshot of vehicles, movements and maintenance across your assigned facilities.",
      },
      { property: "og:title", content: "Operations overview — Fleetwize" },
      {
        property: "og:description",
        content: "Vehicles, movements and maintenance attention across your facilities.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Overview,
});

function Overview() {
  const { inScope, scopeLabel } = useFacilityScope();
  const [range, setRange] = useState("7d");

  const data = useMemo(() => {
    const vehicles = SAMPLE_VEHICLES.filter((v) => inScope(v.facilityId));
    const maintenance = SAMPLE_MAINTENANCE.filter(
      (m) => inScope(m.facilityId) && isMaintenanceOpen(m.status),
    );
    const movements = SAMPLE_MOVEMENTS.filter((m) => inScope(m.facilityId)).sort((a, b) =>
      b.at.localeCompare(a.at),
    );
    const exceptions = SAMPLE_AUDIT.filter(
      (a) => a.outcome !== "success" && inScope(a.facilityId),
    );
    return {
      total: vehicles.filter((v) => v.status !== "ownership_transferred" && v.status !== "inactive")
        .length,
      inFacility: vehicles.filter((v) => v.status === "in_facility").length,
      inCustody: vehicles.filter((v) => v.status === "in_custody").length,
      maintenanceVehicles: new Set(maintenance.map((m) => m.vehicleId)).size,
      maintenance,
      movements,
      exceptions,
    };
  }, [inScope]);

  return (
    <AppShell>
      <PageHeader
        eyebrow="Fleet operations"
        title="Operations overview"
        description={`A snapshot of fleet activity across ${scopeLabel.toLowerCase()}.`}
        actions={
          <>
            <Select value={range} onValueChange={setRange}>
              <SelectTrigger className="w-[160px] gap-2" aria-label="Date range">
                <CalendarRange className="size-4 text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="today">Today</SelectItem>
                <SelectItem value="7d">Last 7 days</SelectItem>
                <SelectItem value="30d">Last 30 days</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline">
              <Download /> Export
            </Button>
            <Button asChild>
              <Link to="/vehicles">
                <Plus /> Add vehicle
              </Link>
            </Button>
          </>
        }
      />

      <SampleDataNotice milestone="Milestone 8" />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <KpiCard
          label="Total vehicles"
          value={data.total}
          definition="Active registered vehicles in scope"
          to="/vehicles"
        />
        <KpiCard
          label="In facility"
          value={data.inFacility}
          definition="Checked in and on site"
          to="/vehicles"
          tone="success"
        />
        <KpiCard
          label="In temporary custody"
          value={data.inCustody}
          definition="Handed over; legal owner unchanged"
          to="/movements"
          tone="info"
        />
        <KpiCard
          label="Maintenance attention"
          value={data.maintenanceVehicles}
          definition="Vehicles with an open maintenance record"
          to="/maintenance"
          tone="warning"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Panel
          title="Recent movements"
          className="xl:col-span-2"
          action={
            <Link to="/movements" className="text-sm font-medium text-primary hover:underline">
              View all
            </Link>
          }
        >
          {data.movements.length === 0 ? (
            <EmptyState title="No movements in scope" description="Movements recorded at these facilities will appear here." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Reference</TableHead>
                  <TableHead>Vehicle</TableHead>
                  <TableHead>Event</TableHead>
                  <TableHead className="hidden md:table-cell">From → To</TableHead>
                  <TableHead className="hidden lg:table-cell">Actor</TableHead>
                  <TableHead className="pr-5 text-right">Time</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.movements.slice(0, 6).map((m) => {
                  const t = MOVEMENT_TYPE[m.type];
                  return (
                    <TableRow key={m.id}>
                      <TableCell className="pl-5 font-mono text-xs font-medium">{m.ref}</TableCell>
                      <TableCell className="whitespace-nowrap font-medium">{vehicleById(m.vehicleId)?.registration}</TableCell>
                      <TableCell>
                        <StatusBadge tone={t.tone} label={t.label} />
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground md:table-cell">
                        {m.from} → {m.to}
                      </TableCell>
                      <TableCell className="hidden whitespace-nowrap lg:table-cell">{m.actor}</TableCell>
                      <TableCell className="tabular whitespace-nowrap pr-5 text-right text-muted-foreground">
                        {formatDateTime(m.at)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </Panel>

        <div className="space-y-6">
          <Panel
            title="Maintenance attention"
            action={
              <Link to="/maintenance" className="text-sm font-medium text-primary hover:underline">
                View all
              </Link>
            }
          >
            {data.maintenance.length === 0 ? (
              <EmptyState title="Nothing needs attention" description="Open maintenance records will appear here." />
            ) : (
              <ul className="divide-y">
                {data.maintenance.map((m) => (
                  <li key={m.id} className="flex items-start justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {vehicleById(m.vehicleId)?.registration} · {m.title}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {facilityName(m.facilityId)} · {m.targetDate ? `Target ${formatDate(m.targetDate)}` : "Not scheduled"}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <StatusBadge {...MAINTENANCE_STATUS[m.status]} />
                      <span className="text-[0.6875rem] text-muted-foreground">
                        {PRIORITY[m.priority].label} priority
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Recent exceptions">
            {data.exceptions.length === 0 ? (
              <EmptyState title="No exceptions" description="Denied or failed actions will appear here." />
            ) : (
              <ul className="divide-y">
                {data.exceptions.map((a) => (
                  <li key={a.id} className="flex items-start gap-3 px-5 py-3.5">
                    <AlertOctagon className="mt-0.5 size-4 shrink-0 text-danger" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{a.action}</p>
                      <p className="text-xs text-muted-foreground">
                        {a.actor} · {a.record} · {formatDateTime(a.at)}
                      </p>
                    </div>
                    <StatusBadge
                      tone={a.outcome === "denied" ? "warning" : "danger"}
                      label={a.outcome === "denied" ? "Denied" : "Failed"}
                    />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </AppShell>
  );
}
