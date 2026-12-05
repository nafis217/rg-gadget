import React from "react";
import { Smartphone, Laptop, Camera, Watch, Headphones } from "lucide-react";
import { cn } from "@/lib/utils";

interface ProductVisualProps {
  label: string;
  categorySlug: string;
  glowHex?: string;
  className?: string;
}

/**
 * Clean replaceable placeholder visual for products with an ORBIT ring and optional variant glow.
 */
export function ProductVisual({ label, categorySlug, glowHex, className }: ProductVisualProps) {
  const Icon =
    categorySlug === "dji"
      ? Camera
      : categorySlug === "fitness"
      ? Watch
      : categorySlug === "accessories"
      ? Headphones
      : label.toLowerCase().includes("macbook")
      ? Laptop
      : Smartphone;

  return (
    <div
      className={cn(
        "relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-card bg-surface border border-border",
        className
      )}
    >
      <div
        className="pointer-events-none absolute h-36 w-36 rounded-full opacity-30 blur-2xl transition-colors duration-500"
        style={{ background: glowHex || "var(--violet)" }}
      />
      <div className="relative flex h-28 w-28 items-center justify-center rounded-full orbit-border bg-surface-2/80 shadow-soft">
        <Icon className="h-11 w-11 text-[var(--accent)]" strokeWidth={1.5} />
      </div>
      <span className="absolute bottom-3 left-3 right-3 truncate text-center font-mono text-[11px] text-foreground-muted">
        {label} · Placeholder
      </span>
    </div>
  );
}

