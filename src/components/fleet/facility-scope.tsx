import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

import { SAMPLE_FACILITIES } from "@/lib/sample-data";

/**
 * Current facility scope. "all" means every facility the user is assigned to —
 * never facilities outside their assignments (FAC-02).
 * M3 replaces the sample list with the signed-in user's assignments.
 */
type Scope = "all" | string;

interface FacilityScopeValue {
  scope: Scope;
  setScope: (s: Scope) => void;
  facilities: { id: string; name: string; code: string }[];
  inScope: (facilityId: string | null) => boolean;
  scopeLabel: string;
}

const Ctx = createContext<FacilityScopeValue | null>(null);

export function FacilityScopeProvider({ children }: { children: ReactNode }) {
  const [scope, setScope] = useState<Scope>("all");
  const facilities = SAMPLE_FACILITIES;

  const value = useMemo<FacilityScopeValue>(
    () => ({
      scope,
      setScope,
      facilities,
      inScope: (id) => scope === "all" || id === scope,
      scopeLabel:
        scope === "all"
          ? "All assigned facilities"
          : (facilities.find((f) => f.id === scope)?.name ?? "Facility"),
    }),
    [scope, facilities],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFacilityScope() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useFacilityScope must be used inside FacilityScopeProvider");
  return v;
}
