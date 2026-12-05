import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-pill px-3 py-1 text-xs font-semibold tracking-wide",
  {
    variants: {
      variant: {
        default: "bg-surface-2 text-foreground border border-border",
        violet: "bg-[var(--accent)] text-[var(--accent-foreground)]",
        aqua: "bg-surface-2 text-foreground border border-border",
        amber: "bg-amber text-ink",
        lime: "bg-surface-2 text-foreground border border-border",
        success: "bg-success text-white",
        danger: "bg-danger text-white",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant, className }))} {...props} />;
}

