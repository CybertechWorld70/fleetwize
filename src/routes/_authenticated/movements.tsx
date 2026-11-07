import { createFileRoute } from "@tanstack/react-router";
import { ArrowLeftRight } from "lucide-react";
import { useMemo, useState } from "react";

import { AppShell } from "@/components/fleet/AppShell";
import { useFacilityScope } from "@/components/fleet/facility-scope";
import { PageHeader, Panel } from "@/components/fleet/PageHeader";
import { SampleDataNotice } from "@/components/fleet/SampleDataNotice";
import { EmptyState } from "@/components/fleet/States";
import { StatusBadge } from "@/components/fleet/StatusBadge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MOVEMENT_TYPE, type MovementType } from "@/lib/domain";
import { formatDateTime } from "@/lib/format";
import { facilityName, SAMPLE_MOVEMENTS, vehicleById } from "@/lib/sample-data";

export const Route = createFileRoute("/_authenticated/movements")({
  head: () => ({
    meta: [
      { title: "Movements — Fleetwize" },
      { name: "description", content: "Check-ins, temporary handovers, returns, ownership and facility transfers." },
      { property: "og:title", content: "Movements — Fleetwize" },
      { property: "og:description", content: "Attributable movement history across facilities." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Movements,
});

// Custody and ownership are separate filters — never combined into a generic "check out".
const GROUPS: { id: string; label: string; types: MovementType[] | null }[] = [
  { id: "all", label: "All events", types: null },
  { id: "custody", label: "Temporary custody", types: ["temporary_handover", "return", "check_in"] },
  { id: "ownership", label: "Ownership transfers", types: ["ownership_transfer"] },
  { id: "facility", label: "Facility transfers", types: ["facility_transfer"] },
  { id: "corrections", label: "Reversals", types: ["reversal"] },
];

function Movements() {
  const { inScope } = useFacilityScope();
  const [group, setGroup] = useState("all");

  const rows = useMemo(() => {
    const types = GROUPS.find((g) => g.id === group)?.types;
    return SAMPLE_MOVEMENTS.filter((m) => inScope(m.facilityId))
      .filter((m) => !types || types.includes(m.type))
      .sort((a, b) => b.at.localeCompare(a.at));
  }, [group, inScope]);

  return (
    <AppShell>
      <PageHeader
        eyebrow="History"
        title="Movements"
        description="Completed movements are never edited or deleted. Corrections are recorded as linked reversal events."
      />
      <SampleDataNotice milestone="Milestone 5" />
      <Panel>
        <div className="overflow-x-auto border-b px-4 py-3">
          <Tabs value={group} onValueChange={setGroup}>
            <TabsList>
              {GROUPS.map((g) => (
                <TabsTrigger key={g.id} value={g.id}>
                  {g.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
        {rows.length === 0 ? (
          <EmptyState icon={ArrowLeftRight} title="No events of this type" description="Events in your facility scope will appear here." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Event ID</TableHead>
                <TableHead>Vehicle</TableHead>
                <TableHead>Event type</TableHead>
                <TableHead className="hidden md:table-cell">From → To</TableHead>
                <TableHead className="hidden lg:table-cell">Facility</TableHead>
                <TableHead className="hidden lg:table-cell">Actor</TableHead>
                <TableHead className="pr-5 text-right">Timestamp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="pl-5 font-mono text-xs font-medium">{m.ref}</TableCell>
                  <TableCell className="whitespace-nowrap font-medium">{vehicleById(m.vehicleId)?.registration}</TableCell>
                  <TableCell>
                    <StatusBadge {...MOVEMENT_TYPE[m.type]} />
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">
                    {m.from} → {m.to}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">{facilityName(m.facilityId)}</TableCell>
                  <TableCell className="hidden lg:table-cell">{m.actor}</TableCell>
                  <TableCell className="tabular pr-5 text-right text-muted-foreground">{formatDateTime(m.at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>
    </AppShell>
  );
}
