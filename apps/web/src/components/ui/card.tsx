import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({
  className,
  orbit = false,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { orbit?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-card bg-surface-2 text-foreground border border-border shadow-soft transition-all duration-300",
        orbit && "orbit-border",
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-6 pb-3", className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn("font-heading text-lg font-semibold", className)} {...props} />;
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-6 pt-0", className)} {...props} />;
}

