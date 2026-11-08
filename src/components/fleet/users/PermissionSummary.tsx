import { ShieldCheck } from "lucide-react";

import { ROLE_SUMMARY } from "@/lib/access";
import { ROLE_LABEL, type Role } from "@/lib/domain";

/** "Display effective permissions before save" (design spec W05). */
export function PermissionSummary({ roles }: { roles: Role[] }) {
  const unique = [...new Set(roles)];
  return (
    <div className="rounded-lg bg-muted px-4 py-3">
      <p className="mb-2 flex items-center gap-2 text-sm font-medium">
        <ShieldCheck className="size-4 text-primary" /> What this access allows
      </p>
      {unique.length === 0 ? (
        <p className="text-xs text-muted-foreground">No access selected — this person won't be able to see anything.</p>
      ) : (
        <div className="space-y-2">
          {unique.map((r) => (
            <div key={r}>
              <p className="text-xs font-semibold">{ROLE_LABEL[r]}</p>
              <ul className="ml-4 list-disc text-xs text-muted-foreground">
                {ROLE_SUMMARY[r].map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
      <p className="mt-2 text-[0.6875rem] text-muted-foreground">Provisional summary — see decision log P-15/P-16.</p>
    </div>
  );
}
