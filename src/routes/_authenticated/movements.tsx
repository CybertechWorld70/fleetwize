import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeftRight, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { AppShell } from "@/components/fleet/AppShell";
import { useFacilityScope } from "@/components/fleet/facility-scope";
import { PageHeader, Panel } from "@/components/fleet/PageHeader";
import { EmptyState, ErrorState, LoadingRows } from "@/components/fleet/States";
import { StatusBadge } from "@/components/fleet/StatusBadge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MOVEMENT_TYPE } from "@/lib/domain";
import { formatDateTime } from "@/lib/format";
import { filterMovements, movementsQueryOptions } from "@/lib/movements.queries";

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

const GROUPS = [
  { id: "all", label: "All events" },
  { id: "custody", label: "Temporary custody" },
  { id: "ownership", label: "Ownership transfers" },
  { id: "facility", label: "Facility transfers" },
  { id: "corrections", label: "Reversals" },
] as const;

type MovementGroup = (typeof GROUPS)[number]["id"];

function Movements() {
  const { inScope } = useFacilityScope();
  const [group, setGroup] = useState<MovementGroup>("all");
  const [search, setSearch] = useState("");
  const movements = useQuery(movementsQueryOptions);

  const rows = useMemo(
    () => filterMovements(movements.data ?? [], { group, search, inScope }),
    [movements.data, group, search, inScope],
  );

  return (
    <AppShell>
      <PageHeader
        eyebrow="History"
        title="Movements"
        description="Completed movements are never edited or deleted. Corrections are recorded as linked reversal events."
      />
      <Panel>
        <div className="space-y-3 border-b p-4">
          <div className="relative max-w-lg">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search reference, vehicle, facility or actor"
              aria-label="Search movements"
              className="pl-9"
            />
          </div>
          <div className="overflow-x-auto">
            <Tabs value={group} onValueChange={(value) => setGroup(value as MovementGroup)}>
              <TabsList>
                {GROUPS.map((item) => (
                  <TabsTrigger key={item.id} value={item.id}>
                    {item.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
        </div>

        {movements.isPending ? (
          <LoadingRows rows={6} />
        ) : movements.isError ? (
          <ErrorState onRetry={() => void movements.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={ArrowLeftRight}
            title={search ? "No movements match" : "No events of this type"}
            description={search ? "Try a different search." : "Events in your facility scope will appear here."}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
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
                  {rows.map((movement) => (
                    <TableRow key={movement.id}>
                      <TableCell className="pl-5 font-mono text-xs font-medium">{movement.ref}</TableCell>
                      <TableCell className="whitespace-nowrap font-medium"><Link to="/vehicles/$vehicleId" params={{ vehicleId: movement.vehicleId }} className="text-primary hover:underline">{movement.registration}</Link></TableCell>
                      <TableCell>
                        <StatusBadge {...MOVEMENT_TYPE[movement.type]} />
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground md:table-cell">
                        {movement.fromLabel} → {movement.toLabel}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {movement.destinationFacilityName
                          ? `${movement.facilityName} → ${movement.destinationFacilityName}`
                          : movement.facilityName}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">{movement.actorName}</TableCell>
                      <TableCell className="tabular whitespace-nowrap pr-5 text-right text-muted-foreground">
                        {formatDateTime(movement.occurredAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <p className="border-t px-5 py-3 text-xs text-muted-foreground">
              Showing {rows.length} of {movements.data?.length ?? 0} most recent events visible to your account (up to 500).
            </p>
          </>
        )}
      </Panel>
    </AppShell>
  );
}
