import { createFileRoute } from "@tanstack/react-router";
import { Plus, Wrench } from "lucide-react";
import { useMemo } from "react";

import { AppShell } from "@/components/fleet/AppShell";
import { useFacilityScope } from "@/components/fleet/facility-scope";
import { PageHeader, Panel } from "@/components/fleet/PageHeader";
import { SampleDataNotice } from "@/components/fleet/SampleDataNotice";
import { EmptyState } from "@/components/fleet/States";
import { StatusBadge } from "@/components/fleet/StatusBadge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MAINTENANCE_STATUS, PRIORITY, type MaintenanceStatus } from "@/lib/domain";
import { formatDate, formatDateTime } from "@/lib/format";
import { facilityName, SAMPLE_MAINTENANCE, vehicleById } from "@/lib/sample-data";

export const Route = createFileRoute("/_authenticated/maintenance")({
  head: () => ({
    meta: [
      { title: "Maintenance — Fleetwize" },
      { name: "description", content: "Maintenance workboard: reported, scheduled, in progress and completed work." },
      { property: "og:title", content: "Maintenance — Fleetwize" },
      { property: "og:description", content: "Track maintenance from report to closure." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Maintenance,
});

const STRIP: MaintenanceStatus[] = ["reported", "scheduled", "in_progress", "completed"];

function Maintenance() {
  const { inScope } = useFacilityScope();
  const rows = useMemo(
    () =>
      SAMPLE_MAINTENANCE.filter((m) => inScope(m.facilityId)).sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt),
      ),
    [inScope],
  );

  return (
    <AppShell>
      <PageHeader
        eyebrow="Workboard"
        title="Maintenance"
        description="Reported → Scheduled → In progress → Completed → Closed. Cancelled is allowed before completion."
        actions={
          <Button disabled title="Arrives in Milestone 6">
            <Plus /> Create maintenance record
          </Button>
        }
      />
      <SampleDataNotice milestone="Milestone 6" />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {STRIP.map((s) => (
          <div key={s} className="surface-card flex items-center justify-between p-4">
            <StatusBadge {...MAINTENANCE_STATUS[s]} />
            <span className="text-2xl font-semibold tabular">{rows.filter((r) => r.status === s).length}</span>
          </div>
        ))}
      </div>

      <Panel title="Worklist">
        {rows.length === 0 ? (
          <EmptyState icon={Wrench} title="No maintenance records" description="Records created for vehicles in scope appear here." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Reference</TableHead>
                <TableHead>Vehicle</TableHead>
                <TableHead className="hidden md:table-cell">Issue / work type</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden xl:table-cell">Assigned</TableHead>
                <TableHead className="hidden lg:table-cell">Target date</TableHead>
                <TableHead className="hidden lg:table-cell pr-5">Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="pl-5 font-mono text-xs font-medium">{m.ref}</TableCell>
                  <TableCell>
                    <p className="font-medium">{vehicleById(m.vehicleId)?.registration}</p>
                    <p className="text-xs text-muted-foreground">{facilityName(m.facilityId)}</p>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <p>{m.title}</p>
                    <p className="text-xs text-muted-foreground">{m.category}</p>
                  </TableCell>
                  <TableCell>
                    <StatusBadge {...PRIORITY[m.priority]} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge {...MAINTENANCE_STATUS[m.status]} />
                  </TableCell>
                  <TableCell className="hidden xl:table-cell">
                    {m.assignee ?? <span className="text-muted-foreground">Unassigned</span>}
                  </TableCell>
                  <TableCell className="tabular hidden lg:table-cell">{formatDate(m.targetDate)}</TableCell>
                  <TableCell className="tabular hidden pr-5 text-muted-foreground lg:table-cell">
                    {formatDateTime(m.updatedAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>
    </AppShell>
  );
}
