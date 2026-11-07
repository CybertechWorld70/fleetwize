import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/**
 * One-time setup (PROVISIONAL P-11): while no System Admin exists, the first person can invite
 * themselves; the database makes that first account the System Admin. Closed for good afterwards.
 * Public on purpose — it only reveals whether setup is still open.
 */
async function systemAdminExists() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { count, error } = await supabaseAdmin
    .from("user_roles")
    .select("id", { count: "exact", head: true })
    .eq("role", "system_admin");
  if (error) throw new Error("Could not check setup status");
  return (count ?? 0) > 0;
}

export const getSetupStatus = createServerFn({ method: "GET" }).handler(async () => {
  return { needsSetup: !(await systemAdminExists()) };
});

const BootstrapInput = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(254),
  origin: z.string().url(),
});

export const bootstrapFirstAdmin = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => BootstrapInput.parse(input))
  .handler(async ({ data }) => {
    if (await systemAdminExists()) {
      throw new Error("Fleetwize is already set up. Ask your System Admin for an invitation.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const redirectTo = `${new URL(data.origin).origin}/reset-password`;
    const { error } = await supabaseAdmin.auth.admin.inviteUserByEmail(data.email, {
      data: { full_name: data.fullName },
      redirectTo,
    });
    if (error) {
      console.error("[setup] invite failed", error.message);
      throw new Error("We couldn't send the invitation email. Please try again in a few minutes.");
    }
    return { ok: true as const };
  });
