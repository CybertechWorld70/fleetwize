import { queryOptions, type QueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

import type { AccessSubject, FacilityRole } from "./access";
import type { AccountStatus } from "./domain";

export interface MyFacility {
  id: string;
  code: string;
  name: string;
  role: FacilityRole | null; // null = visible through System Admin, no facility role
}

export interface Me extends AccessSubject {
  email: string;
  fullName: string;
  phone: string | null;
  facilities: MyFacility[];
  signInMethods: string[];
}

/** The signed-in user's profile, global role and facility assignments (read through access policies). */
export const meQueryOptions = queryOptions({
  queryKey: ["me"],
  staleTime: 60_000,
  queryFn: async (): Promise<Me | null> => {
    const { data: auth } = await supabase.auth.getUser();
    const user = auth.user;
    if (!user) return null;

    const [profileRes, rolesRes, assignRes] = await Promise.all([
      supabase.from("profiles").select("id, full_name, email, phone, status").eq("id", user.id).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", user.id),
      supabase
        .from("user_facilities")
        .select("facility_id, role, active, facilities(id, code, name, active)")
        .eq("user_id", user.id)
        .eq("active", true),
    ]);
    if (profileRes.error) throw profileRes.error;
    if (rolesRes.error) throw rolesRes.error;
    if (assignRes.error) throw assignRes.error;

    const status = (profileRes.data?.status ?? "invited") as AccountStatus;
    const isSystemAdmin = (rolesRes.data ?? []).some((r) => r.role === "system_admin");
    const assignments = (assignRes.data ?? [])
      .filter((a) => a.facilities?.active)
      .map((a) => ({ facilityId: a.facility_id, role: a.role as FacilityRole, active: a.active }));

    let facilities: MyFacility[] = (assignRes.data ?? [])
      .filter((a) => a.facilities?.active)
      .map((a) => ({ id: a.facilities!.id, code: a.facilities!.code, name: a.facilities!.name, role: a.role }));

    if (isSystemAdmin && status === "active") {
      const all = await supabase.from("facilities").select("id, code, name").eq("active", true).order("name");
      if (all.error) throw all.error;
      const roleById = new Map(facilities.map((f) => [f.id, f.role]));
      facilities = (all.data ?? []).map((f) => ({ ...f, role: roleById.get(f.id) ?? null }));
    } else {
      facilities.sort((a, b) => a.name.localeCompare(b.name));
    }

    return {
      id: user.id,
      email: profileRes.data?.email || user.email || "",
      fullName: profileRes.data?.full_name || user.email || "",
      phone: profileRes.data?.phone ?? null,
      status,
      isSystemAdmin,
      assignments,
      facilities,
      signInMethods: (user.identities ?? []).map((i) => i.provider),
    };
  },
});

export function initialsOf(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .map((p) => p[0]!.toUpperCase())
      .slice(0, 2)
      .join("") || "?"
  );
}

/** Ordered sign-out: stop queries, drop cached data, end the session. Caller then navigates to /auth (replace). */
export async function signOutEverywhere(queryClient: QueryClient) {
  await queryClient.cancelQueries();
  queryClient.clear();
  await supabase.auth.signOut();
}

/** Signed-in home. */
export const HOME = "/overview";

/** Only same-origin paths are allowed as post-sign-in destinations. */
export function safeRedirect(target: unknown): string {
  if (typeof target !== "string" || target === "" || target === "/") return HOME;
  try {
    const url = new URL(target, "http://x.invalid");
    if (url.origin !== "http://x.invalid") {
      // Absolute URL: keep only if it points at this app.
      if (typeof window !== "undefined" && url.origin === window.location.origin) {
        return url.pathname + url.search + url.hash;
      }
      return HOME;
    }
    const path = url.pathname + url.search + url.hash;
    if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/auth") || path === "/") return HOME;
    return path;
  } catch {
    return HOME;
  }
}
