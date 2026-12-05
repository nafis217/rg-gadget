import React from "react";
import { cn } from "@/lib/utils";

interface OrbitLogoProps {
  showTagline?: boolean;
  compact?: boolean;
  className?: string;
}

/**
 * RG Gadget logo: "RG" monogram followed by "GADGET".
 */
export function OrbitLogo({ showTagline = false, compact = false, className }: OrbitLogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--accent)]">
        <span className="font-heading text-xs font-bold tracking-tight text-[var(--accent-foreground)]">RG</span>
      </div>
      <div className="flex flex-col leading-none">
        <span
          className={cn(
            "font-heading font-bold tracking-wider text-foreground",
            compact ? "text-base" : "text-lg"
          )}
        >
          GADGET
        </span>
        {showTagline && (
          <span className="mt-0.5 text-[11px] font-medium text-foreground-muted">
            Gadgets, delivered nationwide.
          </span>
        )}
      </div>
    </div>
  );
}

