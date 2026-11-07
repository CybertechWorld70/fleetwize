import { createFileRoute } from "@tanstack/react-router";
import { Building2, Plus } from "lucide-react";

import { AppShell } from "@/components/fleet/AppShell";
import { PageHeader, Panel } from "@/components/fleet/PageHeader";
import { SampleDataNotice } from "@/components/fleet/SampleDataNotice";
import { StatusBadge } from "@/components/fleet/StatusBadge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SAMPLE_FACILITIES, SAMPLE_USERS, SAMPLE_VEHICLES } from "@/lib/sample-data";

export const Route = createFileRoute("/_authenticated/facilities")({
  head: () => ({
    meta: [
      { title: "Facilities — Fleetwize" },
      { name: "description", content: "Facility directory with vehicle and assigned-user counts." },
      { property: "og:title", content: "Facilities — Fleetwize" },
      { property: "og:description", content: "Every facility, its vehicles and assigned staff." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Facilities,
});

function Facilities() {
  return (
    <AppShell>
      <PageHeader
        eyebrow="Directory"
        title="Facilities"
        description="Facilities are created, edited and archived by System Admins (provisional rule P-06)."
        actions={
          <Button disabled title="Arrives in Milestone 7">
            <Plus /> Add facility
          </Button>
        }
      />
      <SampleDataNotice milestone="Milestone 7" />
      <Panel>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-5">Facility</TableHead>
              <TableHead className="hidden md:table-cell">Location</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Vehicles</TableHead>
              <TableHead className="pr-5 text-right">Assigned users</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {SAMPLE_FACILITIES.map((f) => (
              <TableRow key={f.id}>
                <TableCell className="pl-5">
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                      <Building2 className="size-4" />
                    </span>
                    <div>
                      <p className="font-medium">{f.name}</p>
                      <p className="font-mono text-[0.6875rem] text-muted-foreground">{f.code}</p>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="hidden md:table-cell">{f.location}</TableCell>
                <TableCell>
                  <StatusBadge tone={f.active ? "success" : "neutral"} label={f.active ? "Active" : "Archived"} />
                </TableCell>
                <TableCell className="tabular text-right">
                  {SAMPLE_VEHICLES.filter((v) => v.facilityId === f.id).length}
                </TableCell>
                <TableCell className="tabular pr-5 text-right">
                  {SAMPLE_USERS.filter((u) => u.assignments.some((a) => a.facilityId === f.id)).length}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Panel>
    </AppShell>
  );
}
