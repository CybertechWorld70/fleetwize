import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * User administration actions that need the sign-in service (sending invitations, blocking sign-in).
 * Each one first asks the database, as the signed-in caller, whether the action is allowed;
 * role changes themselves go straight to the permission-checking database functions.
 */

function friendly(message: string | undefined, fallback: string) {
  if (!message) return fallback;
  // Database permission messages are written for people; pass them through.
  return message.replace(/^.*?:\s(?=[A-Z])/, "");
}

const FacilityRole = z.enum(["vehicle_analyst", "vehicle_admin", "vehicle_manager"]);

const InviteInput = z.object({
  fullName: z.string().trim().min(2, "Enter the person's full name").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(254),
  assignments: z
    .array(z.object({ facilityId: z.string().uuid(), role: FacilityRole }))
    .max(50)
    .refine((a) => new Set(a.map((x) => x.facilityId)).size === a.length, "Each facility can only be listed once"),
  makeSystemAdmin: z.boolean().default(false),
  origin: z.string().url(),
});

export const inviteUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => InviteInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // 1. Permission pre-check as the caller (raises if any requested access isn't allowed).
    const check = await supabase.rpc("admin_check_invite", {
      _assignments: data.assignments.map((a) => ({ facility_id: a.facilityId, role: a.role })),
      _make_system_admin: data.makeSystemAdmin,
    });
    if (check.error) throw new Error(friendly(check.error.message, "You are not allowed to invite this person"));

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // 2. Existing account? Then only add access; otherwise send the invitation.
    const existing = await supabaseAdmin.from("profiles").select("id, full_name, status").ilike("email", data.email).maybeSingle();
    if (existing.error) throw new Error("Could not look up this email address");

    let targetId = existing.data?.id;
    let invited = false;
    if (!targetId) {
      const redirectTo = `${new URL(data.origin).origin}/reset-password`;
      const res = await supabaseAdmin.auth.admin.inviteUserByEmail(data.email, {
        data: { full_name: data.fullName },
        redirectTo,
      });
      if (res.error || !res.data.user) {
        console.error("[inviteUser] invite failed", res.error?.message);
        throw new Error("We couldn't send the invitation email. Please try again in a few minutes.");
      }
      targetId = res.data.user.id;
      invited = true;

      const actor = await supabaseAdmin.from("profiles").select("full_name").eq("id", userId).maybeSingle();
      await supabaseAdmin.from("audit_events").insert({
        actor_id: userId,
        actor_name: actor.data?.full_name || "Unknown user",
        action: "User invited",
        entity_type: "user",
        entity_id: targetId,
        entity_label: data.fullName,
        metadata: { email: data.email },
      });
    } else if (targetId === userId) {
      throw new Error("You cannot change your own access");
    }

    // 3. Grant access as the caller — each call re-checks permission and writes its audit event.
    const failures: string[] = [];
    for (const a of data.assignments) {
      const r = await supabase.rpc("admin_assign_facility_role", { _user: targetId, _facility: a.facilityId, _role: a.role });
      if (r.error) failures.push(friendly(r.error.message, "Could not assign a role"));
    }
    if (data.makeSystemAdmin) {
      const r = await supabase.rpc("admin_set_system_admin", { _user: targetId, _grant: true });
      if (r.error) failures.push(friendly(r.error.message, "Could not grant System Admin"));
    }

    return { userId: targetId, invited, alreadyHadAccount: !invited, failures };
  });

const UserIdInput = z.object({ userId: z.string().uuid() });

export const setAccountActive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    UserIdInput.extend({ active: z.boolean(), reason: z.string().trim().max(500).optional() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    // Permission check, status change and audit event happen together in the database.
    const r = await context.supabase.rpc("admin_set_account_status", {
      _user: data.userId,
      _active: data.active,
      ...(data.reason ? { _reason: data.reason } : {}),
    });
    if (r.error) throw new Error(friendly(r.error.message, "Could not change this account"));

    // Deactivated accounts are also blocked from signing in and their sessions stop refreshing.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const ban = await supabaseAdmin.auth.admin.updateUserById(data.userId, {
      ban_duration: data.active ? "none" : "876000h",
    });
    if (ban.error) console.error("[setAccountActive] sign-in block update failed", ban.error.message);
    if (!data.active) await supabaseAdmin.auth.admin.signOut(data.userId, "global").catch(() => undefined);

    return { status: r.data };
  });

export const resendInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => UserIdInput.extend({ origin: z.string().url() }).parse(input))
  .handler(async ({ data, context }) => {
    const check = await context.supabase.rpc("admin_assert_can_manage_user", { _user: data.userId });
    if (check.error) throw new Error(friendly(check.error.message, "You are not allowed to change this account"));

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const profile = await supabaseAdmin.from("profiles").select("email, status, full_name").eq("id", data.userId).maybeSingle();
    if (!profile.data) throw new Error("User not found");
    if (profile.data.status !== "invited") throw new Error("This person has already accepted their invitation");

    const res = await supabaseAdmin.auth.admin.inviteUserByEmail(profile.data.email, {
      data: { full_name: profile.data.full_name },
      redirectTo: `${new URL(data.origin).origin}/reset-password`,
    });
    if (res.error) {
      console.error("[resendInvite] failed", res.error.message);
      throw new Error("We couldn't resend the invitation. Please try again in a few minutes.");
    }
    return { ok: true as const };
  });
