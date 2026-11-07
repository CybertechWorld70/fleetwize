import { cn } from "@/lib/utils";

/** Provisional wordmark — final logo is not yet decided (Design spec §8). */
export function Wordmark({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <span
        aria-hidden
        className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"
      >
        <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 19V5h11" />
          <path d="M6 12h8" />
          <path d="M14 15l4 4" opacity="0.7" />
        </svg>
      </span>
      <span
        className={cn(
          "text-[1.0625rem] font-semibold tracking-tight",
          inverted ? "text-sidebar-accent-foreground" : "text-brand",
        )}
      >
        Fleetwize
      </span>
    </span>
  );
}
