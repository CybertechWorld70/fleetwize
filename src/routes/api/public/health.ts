import { createClient } from "@supabase/supabase-js";
import { createFileRoute } from "@tanstack/react-router";

import type { Database } from "@/integrations/supabase/types";

// Public liveness/readiness probe (Handoff §8 GET /health). Exposes no records.
export const Route = createFileRoute("/api/public/health")({
  server: {
    handlers: {
      GET: async () => {
        const url = process.env["SUPABASE_URL"];
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
        if (!url || !key) {
          return Response.json({ status: "degraded", database: "unconfigured" }, { status: 503 });
        }
        const client = createClient<Database>(url, key, {
          auth: { persistSession: false, autoRefreshToken: false },
          global: {
            fetch: (input, init) => {
              const h = new Headers(init?.headers);
              if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
              h.set("apikey", key);
              return fetch(input, { ...init, headers: h });
            },
          },
        });
        const started = Date.now();
        const { error } = await client.rpc("health_check");
        const body = {
          status: error ? "degraded" : "ok",
          database: error ? "unreachable" : "ok",
          latency_ms: Date.now() - started,
          checked_at: new Date().toISOString(),
        };
        return Response.json(body, {
          status: error ? 503 : 200,
          headers: { "cache-control": "no-store" },
        });
      },
    },
  },
});
