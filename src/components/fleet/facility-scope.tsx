import { useQuery } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { meQueryOptions, type Me, type MyFacility } from "@/lib/session";

/**
 * Current facility scope. "all" means every facility the signed-in user is assigned to
 * (or every active facility for a System Admin) — never facilities outside their access (FAC-02).
 */
type Scope = "all" | string;

interface FacilityScopeValue {
  scope: Scope;
  setScope: (s: Scope) => void;
  facilities: MyFacility[];
  inScope: (facilityId: string | null) => boolean;
  scopeLabel: string;
  me: Me | null | undefined;
  meLoading: boolean;
  meError: boolean;
  refetchMe: () => void;
}

const Ctx = createContext<FacilityScopeValue | null>(null);
const STORAGE_KEY = "fleetwize.facilityScope";

export function FacilityScopeProvider({ children }: { children: ReactNode }) {
  const meQuery = useQuery(meQueryOptions);
  const me = meQuery.data;
  const [scope, setScopeState] = useState<Scope>("all");

  // Restore the last chosen facility after hydration.
  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) setScopeState(saved);
  }, []);

  const facilities = useMemo(() => me?.facilities ?? [], [me]);
  const allowed = useMemo(() => new Set(facilities.map((f) => f.id)), [facilities]);

  // A remembered facility the user no longer has access to falls back to "all".
  const effectiveScope: Scope = scope !== "all" && me && !allowed.has(scope) ? "all" : scope;

  const value = useMemo<FacilityScopeValue>(
    () => ({
      scope: effectiveScope,
      setScope: (s) => {
        setScopeState(s);
        window.localStorage.setItem(STORAGE_KEY, s);
      },
      facilities,
      inScope: (id) => (id ? (effectiveScope === "all" ? allowed.has(id) : id === effectiveScope) : false),
      scopeLabel:
        effectiveScope === "all"
          ? me?.isSystemAdmin
            ? "All facilities"
            : "All assigned facilities"
          : (facilities.find((f) => f.id === effectiveScope)?.name ?? "Facility"),
      me,
      meLoading: meQuery.isPending,
      meError: meQuery.isError,
      refetchMe: () => void meQuery.refetch(),
    }),
    [effectiveScope, facilities, allowed, me, meQuery],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFacilityScope() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useFacilityScope must be used inside FacilityScopeProvider");
  return v;
}

/** The signed-in user. Only call inside AppShell/FieldShell content, where the access gate guarantees it. */
export function useMe(): Me {
  const { me } = useFacilityScope();
  if (!me) throw new Error("useMe called before the access gate resolved");
  return me;
}
