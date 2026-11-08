import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Building2, Loader2, LogOut, MailCheck, UserX } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { hasNoAccess } from "@/lib/access";
import { signOutEverywhere } from "@/lib/session";

import { useFacilityScope } from "./facility-scope";
import { ErrorState } from "./States";
import { Wordmark } from "./Wordmark";

export function useSignOut() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await signOutEverywhere(queryClient);
    await navigate({ to: "/auth", replace: true });
  };
}

function GateCard({ icon: Icon, title, children }: { icon: typeof UserX; title: string; children: ReactNode }) {
  const signOut = useSignOut();
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/60 px-4">
      <div className="surface-card w-full max-w-md space-y-5 p-8 text-center">
        <div className="flex justify-center">
          <Wordmark />
        </div>
        <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
          <Icon className="size-6" />
        </div>
        <div className="space-y-2">
          <h1 className="text-lg font-semibold">{title}</h1>
          <div className="text-sm text-muted-foreground">{children}</div>
        </div>
        <Button variant="outline" className="w-full" onClick={() => void signOut()}>
          <LogOut /> Sign out
        </Button>
      </div>
    </div>
  );
}

/**
 * Shown by AppShell and FieldShell before any page content: covers loading, deactivated,
 * not-yet-accepted invitations and accounts without a facility (design spec M01 states).
 */
export function AccessGate({ children }: { children: ReactNode }) {
  const { me, meLoading, meError, refetchMe } = useFacilityScope();

  if (meLoading || me === null) {
    return (
      <div className="flex min-h-screen items-center justify-center" aria-busy="true">
        <Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Loading your access" />
      </div>
    );
  }
  if (meError || !me) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <ErrorState onRetry={refetchMe} />
      </div>
    );
  }
  if (me.status === "deactivated") {
    return (
      <GateCard icon={UserX} title="This account has been deactivated">
        Ask a Vehicle Manager or System Admin if you think this is a mistake.
      </GateCard>
    );
  }
  if (me.status === "invited") {
    return (
      <GateCard icon={MailCheck} title="Finish accepting your invitation">
        Open the invitation email sent to <span className="font-medium text-foreground">{me.email}</span> and set
        your password to activate your account.
      </GateCard>
    );
  }
  if (hasNoAccess(me)) {
    return (
      <GateCard icon={Building2} title="No facility assigned yet">
        You're signed in as <span className="font-medium text-foreground">{me.email}</span>, but you haven't been
        given a role at any facility. Ask your Vehicle Manager or System Admin to assign you.
      </GateCard>
    );
  }
  return <>{children}</>;
}
