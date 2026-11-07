import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import type { Tone } from "@/lib/domain";
import { cn } from "@/lib/utils";

const accent: Record<Tone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  info: "bg-info",
  neutral: "bg-neutral",
  brand: "bg-brand",
};

/** Metric label, value, definition and a route to the detail view. No invented trends. */
export function KpiCard({
  label,
  value,
  definition,
  to,
  tone = "brand",
}: {
  label: string;
  value: number | string;
  definition: string;
  to: "/vehicles" | "/maintenance" | "/movements";
  tone?: Tone;
}) {
  return (
    <Link
      to={to}
      className="surface-card group relative flex flex-col gap-3 p-5 transition-shadow hover:shadow-raised"
    >
      <span aria-hidden className={cn("absolute inset-x-0 top-0 h-0.5 rounded-t-xl", accent[tone])} />
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
        <ArrowUpRight className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
      </div>
      <span className="type-metric text-foreground">{value}</span>
      <span className="text-xs text-muted-foreground">{definition}</span>
    </Link>
  );
}
