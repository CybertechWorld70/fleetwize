import { cva } from "class-variance-authority";

import type { Tone } from "@/lib/domain";
import { cn } from "@/lib/utils";

const statusBadge = cva(
  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold",
  {
    variants: {
      tone: {
        success: "bg-success-soft text-success",
        warning: "bg-warning-soft text-warning",
        danger: "bg-danger-soft text-danger",
        info: "bg-info-soft text-info",
        neutral: "bg-neutral-soft text-neutral",
        brand: "bg-brand text-brand-foreground",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

const dot = cva("size-1.5 rounded-full", {
  variants: {
    tone: {
      success: "bg-success",
      warning: "bg-warning",
      danger: "bg-danger",
      info: "bg-info",
      neutral: "bg-neutral",
      brand: "bg-brand-foreground",
    },
  },
});

/** Status always carries a text label — colour is never the only signal. */
export function StatusBadge({
  tone,
  label,
  className,
}: {
  tone: Tone;
  label: string;
  className?: string;
}) {
  return (
    <span className={cn(statusBadge({ tone }), className)}>
      <span aria-hidden className={dot({ tone })} />
      {label}
    </span>
  );
}
