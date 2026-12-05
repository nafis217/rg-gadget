import React from "react";
import { cn } from "@/lib/utils";

interface OrbitLogoProps {
  showTagline?: boolean;
  compact?: boolean;
  className?: string;
}

/**
 * ORBIT Logo Mark: "RG" inside the open gradient ring (violet to aqua), followed by "GADGET".
 */
export function OrbitLogo({ showTagline = false, compact = false, className }: OrbitLogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <div className="relative flex h-10 w-10 items-center justify-center">
        <svg
          viewBox="0 0 44 44"
          className="h-10 w-10"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="rgOrbitRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="var(--violet)" />
              <stop offset="100%" stopColor="var(--aqua)" />
            </linearGradient>
          </defs>
          {/* Open ring with a 50deg gap on the right */}
          <path
            d="M 38.2 14.5 A 17.5 17.5 0 1 0 38.2 29.5"
            stroke="url(#rgOrbitRingGrad)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle cx="38.2" cy="14.5" r="2" fill="var(--aqua)" />
        </svg>
        <span className="absolute font-heading text-xs font-bold tracking-tight text-foreground">
          RG
        </span>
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
            Your tech, in orbit.
          </span>
        )}
      </div>
    </div>
  );
}

