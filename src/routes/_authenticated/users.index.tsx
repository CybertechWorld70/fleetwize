import { createFileRoute } from "@tanstack/react-router";
import { UserPlus } from "lucide-react";

import { AppShell } from "@/components/fleet/AppShell";
import { PageHeader, Panel } from "@/components/fleet/PageHeader";
import { SampleDataNotice } from "@/components/fleet/SampleDataNotice";
import { StatusBadge } from "@/components/fleet/StatusBadge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ACCOUNT_STATUS, ROLE_LABEL } from "@/lib/domain";
import { formatDateTime } from "@/lib/format";
import { facilityName, SAMPLE_USERS } from "@/lib/sample-data";

export const Route = createFileRoute("/_authenticated/users/")({
  head: () => ({
    meta: [
      { title: "Users & roles — Fleetwize" },
      { name: "description", content: "Users, per-facility roles and account status." },
      { property: "og:title", content: "Users & roles — Fleetwize" },
      { property: "og:description", content: "Assign facility scope and role separately for each user." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Users,
});

function initials(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("");
}

function Users() {
  return (
    <AppShell>
      <PageHeader
        eyebrow="Administration"
        title="Users & roles"
        description="A user can be assigned to several facilities with a different role at each. Nobody can grant access they don't hold."
        actions={
          <Button disabled title="Arrives in Milestone 3">
            <UserPlus /> Add user
          </Button>
        }
      />
      <SampleDataNotice milestone="Milestone 3" />
      <Panel>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-5">User</TableHead>
              <TableHead>Facility · role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="hidden pr-5 lg:table-cell">Last activity</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {SAMPLE_USERS.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="pl-5">
                  <div className="flex items-center gap-3">
                    <Avatar className="size-9">
                      <AvatarFallback className="bg-accent text-xs font-semibold text-accent-foreground">
                        {initials(u.name)}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium">{u.name}</p>
                      <p className="text-xs text-muted-foreground">{u.email}</p>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <ul className="space-y-1">
                    {u.assignments.map((a) => (
                      <li key={a.facilityId} className="text-sm">
                        <span className="font-medium">{facilityName(a.facilityId)}</span>
                        <span className="text-muted-foreground"> · {ROLE_LABEL[a.role]}</span>
                      </li>
                    ))}
                  </ul>
                </TableCell>
                <TableCell>
                  <StatusBadge {...ACCOUNT_STATUS[u.status]} />
                </TableCell>
                <TableCell className="tabular hidden pr-5 text-muted-foreground lg:table-cell">
                  {u.lastActive ? formatDateTime(u.lastActive) : "Never signed in"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Panel>
    </AppShell>
  );
}
