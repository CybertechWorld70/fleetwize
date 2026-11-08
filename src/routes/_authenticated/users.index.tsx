import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { AppShell } from "@/components/fleet/AppShell";
import { useFacilityScope, useMe } from "@/components/fleet/facility-scope";
import { PageHeader, Panel } from "@/components/fleet/PageHeader";
import { EmptyState, ErrorState, LoadingRows, PermissionDenied } from "@/components/fleet/States";
import { StatusBadge } from "@/components/fleet/StatusBadge";
import { InviteUserDialog } from "@/components/fleet/users/InviteUserDialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { canInvite, canSeeArea } from "@/lib/access";
import { ACCOUNT_STATUS, ROLE_LABEL } from "@/lib/domain";
import { formatDateTime } from "@/lib/format";
import { initialsOf } from "@/lib/session";
import { usersQueryOptions } from "@/lib/users.queries";

export const Route = createFileRoute("/_authenticated/users/")({
  head: () => ({
    meta: [
      { title: "Users & roles — Fleetwize" },
      { name: "description", content: "Invite people and manage per-facility roles and account status." },
      { property: "og:title", content: "Users & roles — Fleetwize" },
      { property: "og:description", content: "Assign facility scope and role separately for each user." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: UsersPage,
});

function UsersPage() {
  return (
    <AppShell>
      <UsersContent />
    </AppShell>
  );
}

function UsersContent() {
  const me = useMe();
  const { inScope, scope } = useFacilityScope();
  const allowed = canSeeArea(me, "users");
  const users = useQuery({ ...usersQueryOptions, enabled: allowed });
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (users.data ?? []).filter((u) => {
      const matches = !term || u.fullName.toLowerCase().includes(term) || u.email.toLowerCase().includes(term);
      const inFacility =
        scope === "all" || u.facilityAccess.some((a) => a.active && inScope(a.facilityId)) || u.id === me.id;
      return matches && inFacility;
    });
  }, [users.data, q, scope, inScope, me.id]);

  if (!allowed) return <PermissionDenied what="user administration" />;

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Users & roles"
        description="Fleetwize is invite-only. Each person gets a role per facility; nobody can grant access they don't hold or change their own."
        actions={canInvite(me) ? <InviteUserDialog /> : undefined}
      />
      <Panel>
        <div className="border-b px-5 py-3">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name or email"
              className="pl-9"
              aria-label="Search users"
            />
          </div>
        </div>
        {users.isPending ? (
          <LoadingRows />
        ) : users.isError ? (
          <ErrorState onRetry={() => void users.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState title="No users match" description="Try a different search or facility." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">User</TableHead>
                <TableHead>Facility · role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden lg:table-cell">Last sign-in</TableHead>
                <TableHead className="w-10 pr-5" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((u) => {
                const active = u.facilityAccess.filter((a) => a.active);
                return (
                  <TableRow key={u.id} className="group">
                    <TableCell className="pl-5">
                      <Link to="/users/$userId" params={{ userId: u.id }} className="flex items-center gap-3">
                        <Avatar className="size-9">
                          <AvatarFallback className="bg-accent text-xs font-semibold text-accent-foreground">
                            {initialsOf(u.fullName)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate font-medium group-hover:underline">
                            {u.fullName}
                            {u.id === me.id && <span className="ml-1.5 text-xs font-normal text-muted-foreground">(you)</span>}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                        </div>
                      </Link>
                    </TableCell>
                    <TableCell>
                      <ul className="space-y-1">
                        {u.isSystemAdmin && (
                          <li className="text-sm font-medium text-primary">{ROLE_LABEL.system_admin} · all facilities</li>
                        )}
                        {active.map((a) => (
                          <li key={a.facilityId} className="text-sm">
                            <span className="font-medium">{a.facilityName}</span>
                            <span className="text-muted-foreground"> · {ROLE_LABEL[a.role]}</span>
                          </li>
                        ))}
                        {!u.isSystemAdmin && active.length === 0 && (
                          <li className="text-sm text-muted-foreground">No facility access</li>
                        )}
                      </ul>
                    </TableCell>
                    <TableCell>
                      <StatusBadge {...ACCOUNT_STATUS[u.status]} />
                    </TableCell>
                    <TableCell className="tabular hidden text-muted-foreground lg:table-cell">
                      {u.lastSeenAt ? formatDateTime(u.lastSeenAt) : "Never signed in"}
                    </TableCell>
                    <TableCell className="pr-5">
                      <Link to="/users/$userId" params={{ userId: u.id }} aria-label={`Open ${u.fullName}`}>
                        <ChevronRight className="size-4 text-muted-foreground" />
                      </Link>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Panel>
    </>
  );
}
