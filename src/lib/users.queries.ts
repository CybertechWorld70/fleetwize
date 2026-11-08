import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

import type { AccessSubject, FacilityRole } from "./access";
import type { AccountStatus } from "./domain";

export interface DirectoryUser extends AccessSubject {
  fullName: string;
  email: string;
  phone: string | null;
  lastSeenAt: string | null;
  createdAt: string;
  facilityAccess: { facilityId: string; facilityName: string; facilityCode: string; role: FacilityRole; active: boolean }[];
}

const SELECT =
  "id, full_name, email, phone, status, last_seen_at, created_at, user_facilities(facility_id, role, active, facilities(name, code))";

type Row = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  status: AccountStatus;
  last_seen_at: string | null;
  created_at: string;
  user_facilities: { facility_id: string; role: FacilityRole; active: boolean; facilities: { name: string; code: string } | null }[];
};

function toUser(r: Row, admins: Set<string>): DirectoryUser {
  const facilityAccess = (r.user_facilities ?? [])
    .map((a) => ({
      facilityId: a.facility_id,
      facilityName: a.facilities?.name ?? "Facility",
      facilityCode: a.facilities?.code ?? "",
      role: a.role,
      active: a.active,
    }))
    .sort((a, b) => a.facilityName.localeCompare(b.facilityName));
  return {
    id: r.id,
    fullName: r.full_name || r.email,
    email: r.email,
    phone: r.phone,
    status: r.status,
    lastSeenAt: r.last_seen_at,
    createdAt: r.created_at,
    isSystemAdmin: admins.has(r.id),
    assignments: facilityAccess.map((a) => ({ facilityId: a.facilityId, role: a.role, active: a.active })),
    facilityAccess,
  };
}

async function systemAdminIds() {
  // System Admins see every global role; others only see their own (access policy).
  const { data, error } = await supabase.from("user_roles").select("user_id").eq("role", "system_admin");
  if (error) throw error;
  return new Set((data ?? []).map((r) => r.user_id));
}

/** Everyone the signed-in user may see (self, people at facilities they manage/administer, or all for System Admin). */
export const usersQueryOptions = queryOptions({
  queryKey: ["users"],
  queryFn: async (): Promise<DirectoryUser[]> => {
    const [res, admins] = await Promise.all([supabase.from("profiles").select(SELECT).order("full_name"), systemAdminIds()]);
    if (res.error) throw res.error;
    return ((res.data ?? []) as unknown as Row[]).map((r) => toUser(r, admins));
  },
});

export interface UserAuditEntry {
  id: string;
  action: string;
  actorName: string;
  createdAt: string;
  reason: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
}

export const userDetailQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: ["users", userId],
    queryFn: async () => {
      const [res, admins, audit] = await Promise.all([
        supabase.from("profiles").select(SELECT).eq("id", userId).maybeSingle(),
        systemAdminIds(),
        supabase
          .from("audit_events")
          .select("id, action, actor_name, created_at, reason, before_data, after_data")
          .eq("entity_type", "user")
          .eq("entity_id", userId)
          .order("created_at", { ascending: false })
          .limit(50),
      ]);
      if (res.error) throw res.error;
      if (audit.error) throw audit.error;
      return {
        user: res.data ? toUser(res.data as unknown as Row, admins) : null,
        audit: (audit.data ?? []).map(
          (a): UserAuditEntry => ({
            id: a.id,
            action: a.action,
            actorName: a.actor_name,
            createdAt: a.created_at,
            reason: a.reason,
            before: a.before_data as Record<string, unknown> | null,
            after: a.after_data as Record<string, unknown> | null,
          }),
        ),
      };
    },
  });
