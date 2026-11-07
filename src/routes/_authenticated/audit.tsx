import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/fleet/AppShell";
import { useFacilityScope } from "@/components/fleet/facility-scope";
import { PageHeader, Panel } from "@/components/fleet/PageHeader";
import { SampleDataNotice } from "@/components/fleet/SampleDataNotice";
import { StatusBadge } from "@/components/fleet/StatusBadge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/format";
import { facilityName, SAMPLE_AUDIT } from "@/lib/sample-data";

export const Route = createFileRoute("/_authenticated/audit")({
  head: () => ({
    meta: [
      { title: "Audit log — Fleetwize" },
      { name: "description", content: "Append-only record of who did what, where and when." },
      { property: "og:title", content: "Audit log — Fleetwize" },
      { property: "og:description", content: "Attributable history of sensitive actions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Audit,
});

const OUTCOME = {
  success: { tone: "success", label: "Success" },
  denied: { tone: "warning", label: "Denied" },
  failed: { tone: "danger", label: "Failed" },
} as const;

function Audit() {
  const { inScope } = useFacilityScope();
  const rows = SAMPLE_AUDIT.filter((a) => a.facilityId === null || inScope(a.facilityId)).sort((a, b) =>
    b.at.localeCompare(a.at),
  );
  return (
    <AppShell>
      <PageHeader
        eyebrow="Accountability"
        title="Audit log"
        description="Append-only. Entries cannot be edited or removed by application users."
      />
      <SampleDataNotice milestone="Milestone 8" />
      <Panel>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-5">Timestamp</TableHead>
              <TableHead>Actor</TableHead>
              <TableHead>Action</TableHead>
              <TableHead className="hidden md:table-cell">Affected record</TableHead>
              <TableHead className="hidden lg:table-cell">Facility</TableHead>
              <TableHead className="pr-5">Outcome</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((a) => (
              <TableRow key={a.id}>
                <TableCell className="tabular pl-5 text-muted-foreground">{formatDateTime(a.at)}</TableCell>
                <TableCell className="font-medium">{a.actor}</TableCell>
                <TableCell>{a.action}</TableCell>
                <TableCell className="hidden font-mono text-xs md:table-cell">{a.record}</TableCell>
                <TableCell className="hidden lg:table-cell">{facilityName(a.facilityId)}</TableCell>
                <TableCell className="pr-5">
                  <StatusBadge {...OUTCOME[a.outcome]} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Panel>
    </AppShell>
  );
}
