import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, CloudUpload } from "lucide-react";

import { FieldShell } from "@/components/fleet/FieldShell";
import { StatusBadge } from "@/components/fleet/StatusBadge";
import { Button } from "@/components/ui/button";
import { isServerConfirmed, MOVEMENT_TYPE, SYNC_STATE } from "@/lib/domain";
import { formatDateTime } from "@/lib/format";
import { SAMPLE_DRAFTS, SAMPLE_MOVEMENTS, vehicleById } from "@/lib/sample-data";

export const Route = createFileRoute("/_authenticated/field/activity")({
  head: () => ({
    meta: [
      { title: "Activity & sync — Fleetwize" },
      { name: "description", content: "Confirmed activity and drafts waiting to sync." },
      { property: "og:title", content: "Activity & sync — Fleetwize" },
      { property: "og:description", content: "Offline drafts are never shown as completed until confirmed." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FieldActivity,
});

function FieldActivity() {
  const drafts = SAMPLE_DRAFTS.filter((d) => !isServerConfirmed(d.state));
  const confirmed = SAMPLE_MOVEMENTS.slice(0, 4);

  return (
    <FieldShell title="Activity">
      <section>
        <h2 className="type-eyebrow mb-2 flex items-center gap-1.5 text-muted-foreground">
          <CloudUpload className="size-3.5" /> Sync queue · on this phone
        </h2>
        <ul className="space-y-2.5">
          {drafts.map((d) => (
            <li key={d.id} className="rounded-xl border border-dashed bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{d.vehicleReg}</p>
                  <p className="text-xs text-muted-foreground">
                    {MOVEMENT_TYPE[d.action].label} · saved {formatDateTime(d.createdAt)}
                  </p>
                </div>
                <StatusBadge {...SYNC_STATE[d.state]} />
              </div>
              {d.state === "conflict" && (
                <div className="mt-3 rounded-lg bg-warning-soft p-3 text-xs text-warning">
                  <p className="font-semibold">The vehicle changed before this synced.</p>
                  <p className="mt-0.5">{d.note}</p>
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" variant="outline" disabled>
                      Edit & resubmit
                    </Button>
                    <Button size="sm" variant="ghost" disabled>
                      Discard
                    </Button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="type-eyebrow mb-2 flex items-center gap-1.5 text-muted-foreground">
          <CheckCircle2 className="size-3.5" /> Confirmed by server
        </h2>
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {confirmed.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="font-medium">{vehicleById(m.vehicleId)?.registration}</p>
                <p className="text-xs text-muted-foreground">
                  {MOVEMENT_TYPE[m.type].label} · {formatDateTime(m.at)}
                </p>
              </div>
              <span className="font-mono text-[0.6875rem] text-muted-foreground">{m.ref}</span>
            </li>
          ))}
        </ul>
      </section>
    </FieldShell>
  );
}
