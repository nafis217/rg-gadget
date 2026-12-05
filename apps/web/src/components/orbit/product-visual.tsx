"use client";

import React, { useState } from "react";
import { Smartphone, Laptop, Camera, Watch, Headphones } from "lucide-react";
import { cn } from "@/lib/utils";

interface ProductVisualProps {
  label: string;
  categorySlug: string;
  glowHex?: string;
  imageUrl?: string | null;
  className?: string;
}

/**
 * Clean replaceable placeholder visual for products with an ORBIT ring and optional variant glow.
 */
export function ProductVisual({ label, categorySlug, glowHex, imageUrl, className }: ProductVisualProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  if (imageUrl && failedUrl !== imageUrl) {
    return (
      <div className={cn("relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-card bg-surface border border-border", className)}>
        <div className="pointer-events-none absolute h-36 w-36 rounded-full opacity-30 blur-2xl" style={{ background: glowHex || "var(--violet)" }} />
        {/* eslint-disable-next-line @next/next/no-img-element -- static export: images are external product photos */}
        <img
          src={imageUrl}
          alt={label}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(imageUrl)}
          className="relative h-full w-full object-contain p-6"
        />
      </div>
    );
  }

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

