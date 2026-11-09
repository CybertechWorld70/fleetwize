import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Loader2, MailPlus, Plus, ShieldCheck, ShieldOff, Trash2, UserCheck, UserX } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/fleet/AppShell";
import { useMe } from "@/components/fleet/facility-scope";
import { PageHeader, Panel } from "@/components/fleet/PageHeader";
import { EmptyState, ErrorState, LoadingRows, PermissionDenied } from "@/components/fleet/States";
import { StatusBadge } from "@/components/fleet/StatusBadge";
import { PermissionSummary } from "@/components/fleet/users/PermissionSummary";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import {
  assignableRoles,
  canChangeAssignment,
  canGrantSystemAdmin,
  canManageUser,
  canSeeArea,
  type FacilityRole,
} from "@/lib/access";
import { ACCOUNT_STATUS, ROLE_LABEL } from "@/lib/domain";
import { formatDateTime } from "@/lib/format";
import { resendInvite, setAccountActive } from "@/lib/users.functions";
import { userDetailQueryOptions, type DirectoryUser } from "@/lib/users.queries";

export const Route = createFileRoute("/_authenticated/users/$userId")({
  head: () => ({
    meta: [
      { title: "User details — Fleetwize" },
      { name: "description", content: "Profile, facility roles, permission summary and access history for a user." },
      { property: "og:title", content: "User details — Fleetwize" },
      { property: "og:description", content: "Per-facility roles and audit history for a Fleetwize user." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: UserDetailPage,
});

function UserDetailPage() {
  return (
    <AppShell>
      <UserDetail />
    </AppShell>
  );
}

function errMsg(e: unknown, fallback: string) {
  return e instanceof Error && e.message ? e.message : fallback;
}

function UserDetail() {
  const { userId } = Route.useParams();
  const me = useMe();
  const allowed = canSeeArea(me, "users") || userId === me.id;
  const detail = useQuery({ ...userDetailQueryOptions(userId), enabled: allowed });

  if (!allowed) return <PermissionDenied what="user administration" />;

  return (
    <>
      <Link to="/users" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
        <ArrowLeft className="size-4" /> Users & roles
      </Link>
      {detail.isPending ? (
        <Panel>
          <LoadingRows rows={5} />
        </Panel>
      ) : detail.isError ? (
        <Panel>
          <ErrorState onRetry={() => void detail.refetch()} />
        </Panel>
      ) : !detail.data.user ? (
        <Panel>
          <EmptyState title="User not found" description="They may be outside the facilities you manage." />
        </Panel>
      ) : (
        <UserBody user={detail.data.user} audit={detail.data.audit} />
      )}
    </>
  );
}

function UserBody({
  user,
  audit,
}: {
  user: DirectoryUser;
  audit: Awaited<ReturnType<NonNullable<ReturnType<typeof userDetailQueryOptions>["queryFn"]>>>["audit"];
}) {
  const me = useMe();
  const queryClient = useQueryClient();
  const isSelf = user.id === me.id;
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["users"] }),
      queryClient.invalidateQueries({ queryKey: ["me"] }),
    ]);
  };

  const setActive = useServerFn(setAccountActive);
  const resend = useServerFn(resendInvite);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [reason, setReason] = useState("");

  const statusMutation = useMutation({
    mutationFn: (v: { active: boolean; reason?: string }) => setActive({ data: { userId: user.id, ...v } }),
    onSuccess: async (_r, v) => {
      toast.success(v.active ? "Account reactivated" : "Account deactivated — sign-in blocked");
      setDeactivateOpen(false);
      setReason("");
      await refresh();
    },
    onError: (e) => toast.error(errMsg(e, "Could not change this account")),
  });

  const resendMutation = useMutation({
    mutationFn: () => resend({ data: { userId: user.id, origin: window.location.origin } }),
    onSuccess: () => toast.success(`Invitation resent to ${user.email}`),
    onError: (e) => toast.error(errMsg(e, "Could not resend the invitation")),
  });

  const adminMutation = useMutation({
    mutationFn: async (grant: boolean) => {
      const { error } = await supabase.rpc("admin_set_system_admin", { _user: user.id, _grant: grant });
      if (error) throw new Error(error.message);
    },
    onSuccess: async (_r, grant) => {
      toast.success(grant ? "System Admin granted" : "System Admin revoked");
      await refresh();
    },
    onError: (e) => toast.error(errMsg(e, "Could not change System Admin access")),
  });

  const manage = canManageUser(me, user);
  const activeAccess = user.facilityAccess.filter((a) => a.active);
  const addable = me.facilities.filter(
    (f) => assignableRoles(me, f.id).length > 0 && !activeAccess.some((a) => a.facilityId === f.id),
  );

  return (
    <>
      <PageHeader
        eyebrow={isSelf ? "Your account" : "User"}
        title={user.fullName}
        description={`${user.email}${user.phone ? ` · ${user.phone}` : ""}`}
        actions={
          <>
            <StatusBadge {...ACCOUNT_STATUS[user.status]} />
            {manage && user.status === "invited" && (
              <Button variant="outline" onClick={() => resendMutation.mutate()} disabled={resendMutation.isPending}>
                {resendMutation.isPending ? <Loader2 className="animate-spin" /> : <MailPlus />} Resend invitation
              </Button>
            )}
            {manage && user.status !== "deactivated" && (
              <Button variant="outline" className="text-danger" onClick={() => setDeactivateOpen(true)}>
                <UserX /> Deactivate
              </Button>
            )}
            {manage && user.status === "deactivated" && (
              <Button
                variant="outline"
                onClick={() => statusMutation.mutate({ active: true })}
                disabled={statusMutation.isPending}
              >
                <UserCheck /> Reactivate
              </Button>
            )}
          </>
        }
      />

      {isSelf && (
        <p className="rounded-lg bg-info-soft px-4 py-3 text-sm text-info">
          This is your own account. Nobody can change their own access — another administrator has to do it.
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <Panel title="Facility access">
            <ul className="divide-y">
              {user.isSystemAdmin && (
                <li className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                  <div>
                    <p className="font-medium">All facilities</p>
                    <p className="text-sm text-primary">{ROLE_LABEL.system_admin}</p>
                  </div>
                  {canGrantSystemAdmin(me, user) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => adminMutation.mutate(false)}
                      disabled={adminMutation.isPending}
                    >
                      <ShieldOff /> Revoke System Admin
                    </Button>
                  )}
                </li>
              )}
              {activeAccess.map((a) => (
                <AssignmentRow key={a.facilityId} user={user} access={a} onChanged={refresh} />
              ))}
              {!user.isSystemAdmin && activeAccess.length === 0 && (
                <li className="px-5 py-6 text-sm text-muted-foreground">No facility access.</li>
              )}
            </ul>
            {!isSelf && addable.length > 0 && <AddAssignment user={user} facilities={addable} onChanged={refresh} />}
            {!user.isSystemAdmin && canGrantSystemAdmin(me, user) && (
              <div className="border-t px-5 py-3">
                <Button variant="ghost" size="sm" onClick={() => adminMutation.mutate(true)} disabled={adminMutation.isPending}>
                  <ShieldCheck /> Make System Admin
                </Button>
              </div>
            )}
          </Panel>

          <Panel title="Access history">
            {audit.length === 0 ? (
              <EmptyState title="No recorded changes yet" />
            ) : (
              <ol className="divide-y">
                {audit.map((e) => (
                  <li key={e.id} className="px-5 py-3">
                    <p className="text-sm">
                      <span className="font-medium">{e.action}</span>
                      {e.after && "role" in e.after && (
                        <span className="text-muted-foreground">
                          {" "}
                          · {ROLE_LABEL[e.after.role as FacilityRole] ?? String(e.after.role)} at {String(e.after.facility)}
                        </span>
                      )}
                      {!e.after && e.before && "role" in e.before && (
                        <span className="text-muted-foreground">
                          {" "}
                          · was {ROLE_LABEL[e.before.role as FacilityRole] ?? String(e.before.role)} at{" "}
                          {String(e.before.facility)}
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {e.actorName} · <span className="tabular">{formatDateTime(e.createdAt)}</span>
                      {e.reason && <> · Reason: {e.reason}</>}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>

        <aside className="space-y-6">
          <Panel title="Permission summary">
            <div className="p-4">
              <PermissionSummary
                roles={[...(user.isSystemAdmin ? (["system_admin"] as const) : []), ...activeAccess.map((a) => a.role)]}
              />
            </div>
          </Panel>
          <Panel title="Account">
            <dl className="space-y-3 p-5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Invited</dt>
                <dd className="tabular">{formatDateTime(user.createdAt)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Last sign-in</dt>
                <dd className="tabular">{user.lastSeenAt ? formatDateTime(user.lastSeenAt) : "Never"}</dd>
              </div>
            </dl>
          </Panel>
        </aside>
      </div>

      <AlertDialog open={deactivateOpen} onOpenChange={setDeactivateOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate {user.fullName}?</AlertDialogTitle>
            <AlertDialogDescription>
              They'll be signed out and blocked from signing in, including with Google. Their history stays intact and
              you can reactivate them later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="deactivate-reason">Reason (required)</Label>
            <Textarea id="deactivate-reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={reason.trim().length < 3 || statusMutation.isPending}
              onClick={(e) => {
                e.preventDefault();
                statusMutation.mutate({ active: false, reason: reason.trim() });
              }}
            >
              {statusMutation.isPending && <Loader2 className="animate-spin" />} Deactivate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function AssignmentRow({
  user,
  access,
  onChanged,
}: {
  user: DirectoryUser;
  access: DirectoryUser["facilityAccess"][number];
  onChanged: () => Promise<void>;
}) {
  const me = useMe();
  const editable = canChangeAssignment(me, user, access.facilityId);
  const roles = assignableRoles(me, access.facilityId);

  const change = useMutation({
    mutationFn: async (role: FacilityRole) => {
      const { error } = await supabase.rpc("admin_assign_facility_role", {
        _user: user.id,
        _facility: access.facilityId,
        _role: role,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("Role updated");
      await onChanged();
    },
    onError: (e) => toast.error(errMsg(e, "Could not change the role")),
  });
  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("admin_remove_facility_role", { _user: user.id, _facility: access.facilityId });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success(`Removed from ${access.facilityName}`);
      await onChanged();
    },
    onError: (e) => toast.error(errMsg(e, "Could not remove access")),
  });

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
      <div className="min-w-0">
        <p className="font-medium">{access.facilityName}</p>
        <p className="text-xs text-muted-foreground">{access.facilityCode}</p>
      </div>
      {editable ? (
        <div className="flex items-center gap-2">
          <Select value={access.role} onValueChange={(v) => change.mutate(v as FacilityRole)} disabled={change.isPending}>
            <SelectTrigger className="h-9 w-44" aria-label={`Role at ${access.facilityName}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {roles.map((r) => (
                <SelectItem key={r} value={r}>
                  {ROLE_LABEL[r]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Remove access to ${access.facilityName}`}
            onClick={() => remove.mutate()}
            disabled={remove.isPending}
          >
            {remove.isPending ? <Loader2 className="animate-spin" /> : <Trash2 />}
          </Button>
        </div>
      ) : (
        <span className="text-sm">{ROLE_LABEL[access.role]}</span>
      )}
    </li>
  );
}

function AddAssignment({
  user,
  facilities,
  onChanged,
}: {
  user: DirectoryUser;
  facilities: { id: string; name: string }[];
  onChanged: () => Promise<void>;
}) {
  const me = useMe();
  const [facilityId, setFacilityId] = useState("");
  const [role, setRole] = useState<FacilityRole>("vehicle_analyst");
  const roles = facilityId ? assignableRoles(me, facilityId) : [];

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("admin_assign_facility_role", { _user: user.id, _facility: facilityId, _role: role });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("Facility access added");
      setFacilityId("");
      await onChanged();
    },
    onError: (e) => toast.error(errMsg(e, "Could not add access")),
  });

  return (
    <div className="flex flex-wrap items-center gap-2 border-t bg-muted/40 px-5 py-3">
      <Select value={facilityId} onValueChange={setFacilityId}>
        <SelectTrigger className="h-9 w-52" aria-label="Facility to add">
          <SelectValue placeholder="Add facility…" />
        </SelectTrigger>
        <SelectContent>
          {facilities.map((f) => (
            <SelectItem key={f.id} value={f.id}>
              {f.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={role} onValueChange={(v) => setRole(v as FacilityRole)} disabled={!facilityId}>
        <SelectTrigger className="h-9 w-44" aria-label="Role">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(roles.length ? roles : (["vehicle_analyst"] as FacilityRole[])).map((r) => (
            <SelectItem key={r} value={r}>
              {ROLE_LABEL[r]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button size="sm" onClick={() => add.mutate()} disabled={!facilityId || !roles.includes(role) || add.isPending}>
        {add.isPending ? <Loader2 className="animate-spin" /> : <Plus />} Add
      </Button>
    </div>
  );
}
