import { Link } from "@tanstack/react-router";
import { Activity, Building2, CloudOff, Home, Truck, User } from "lucide-react";
import type { ReactNode } from "react";

import { needsSyncAttention } from "@/lib/domain";
import { SAMPLE_DRAFTS } from "@/lib/sample-data";
import { cn } from "@/lib/utils";

import { AccessGate } from "./AccessGate";
import { useFacilityScope } from "./facility-scope";
import { Wordmark } from "./Wordmark";

const TABS = [
  { to: "/field", label: "Home", icon: Home, exact: true },
  { to: "/field/vehicles", label: "Vehicles", icon: Truck, exact: false },
  { to: "/field/activity", label: "Activity", icon: Activity, exact: false },
  { to: "/field/profile", label: "Profile", icon: User, exact: false },
] as const;

export function SyncBanner() {
  const pending = SAMPLE_DRAFTS.filter((d) => needsSyncAttention(d.state));
  if (pending.length === 0) return null;
  const conflicts = pending.filter((d) => d.state === "conflict" || d.state === "failed").length;
  return (
    <Link
      to="/field/activity"
      className={cn(
        "flex items-center gap-3 border-b px-4 py-2.5 text-sm font-medium",
        conflicts ? "bg-warning-soft text-warning" : "bg-info-soft text-info",
      )}
    >
      <CloudOff className="size-4 shrink-0" />
      <span className="flex-1">
        {pending.length} draft{pending.length === 1 ? "" : "s"} not yet confirmed
        {conflicts ? ` · ${conflicts} need${conflicts === 1 ? "s" : ""} review` : ""}
      </span>
      <span className="text-xs underline underline-offset-2">Review</span>
    </Link>
  );
}

/** Phone-first shell for Vehicle Analysts (D-002). */
export function FieldShell({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <AccessGate>
      <FieldFrame {...(title ? { title } : {})}>{children}</FieldFrame>
    </AccessGate>
  );
}

function FieldFrame({ children, title }: { children: ReactNode; title?: string }) {
  const { scope, facilities } = useFacilityScope();
  const facility = facilities.find((f) => f.id === scope) ?? facilities[0];

  return (
    <div className="min-h-screen bg-muted/60">
      <div className="mx-auto flex min-h-screen max-w-md flex-col bg-background shadow-raised">
        <header className="sticky top-0 z-20 bg-brand text-brand-foreground">
          <div className="flex h-14 items-center justify-between px-4">
            <Wordmark inverted />
            <span className="flex items-center gap-1.5 rounded-full bg-sidebar-accent px-2.5 py-1 text-xs font-medium">
              <Building2 className="size-3.5" />
              {facility?.name ?? "No facility assigned"}
            </span>
          </div>
          {title && <h1 className="px-4 pb-3 text-lg font-semibold">{title}</h1>}
        </header>
        <SyncBanner />

        <main className="flex-1 space-y-5 px-4 py-5 pb-28">{children}</main>

        <nav
          aria-label="Field app"
          className="fixed inset-x-0 bottom-0 z-20 mx-auto grid max-w-md grid-cols-4 border-t bg-card pb-[env(safe-area-inset-bottom)]"
        >
          {TABS.map(({ to, label, icon: Icon, exact }) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact }}
              className="flex flex-col items-center gap-1 py-2.5 text-[0.6875rem] font-medium text-muted-foreground"
              activeProps={{ className: "text-primary" }}
            >
              <Icon className="size-5" />
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
