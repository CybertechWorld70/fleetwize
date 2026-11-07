import iconAsset from "@/assets/fleetwize-app-icon.png.asset.json";
import logoAsset from "@/assets/fleetwize-logo.png.asset.json";
import { cn } from "@/lib/utils";

/**
 * Brand identity. On navy surfaces we use the app icon + a light wordmark
 * (the full logo's navy lettering disappears on navy). On light surfaces use <FullLogo />.
 */
export function Wordmark({
  className,
  inverted = false,
  iconOnly = false,
}: {
  className?: string;
  inverted?: boolean;
  iconOnly?: boolean;
}) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <img src={iconAsset.url} alt={iconOnly ? "Fleetwize" : ""} className="size-8 shrink-0" width={32} height={32} />
      {!iconOnly && (
        <span className="text-[1.125rem] font-bold italic tracking-tight">
          <span className={inverted ? "text-sidebar-accent-foreground" : "text-brand"}>Fleet</span>
          <span className="text-brand-teal">wize</span>
        </span>
      )}
    </span>
  );
}

export function FullLogo({ className }: { className?: string }) {
  return (
    <img
      src={logoAsset.url}
      alt="Fleetwize — Track · Manage · Optimise"
      className={cn("h-auto w-56", className)}
      width={960}
      height={261}
    />
  );
}
