"use client";

import React, { useState } from "react";
import { Smartphone, Laptop, Camera, Watch, Headphones } from "lucide-react";
import { cn } from "@/lib/utils";

interface ProductVisualProps {
  label: string;
  categorySlug: string;
  /** Kept for API compatibility; the monochrome design no longer tints tiles. */
  glowHex?: string;
  imageUrl?: string | null;
  className?: string;
}

/** Product photo on a clean white tile; a neutral icon when there is no photo or it fails to load. */
export function ProductVisual({ label, categorySlug, imageUrl, className }: ProductVisualProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showPhoto = !!imageUrl && failedUrl !== imageUrl;

  const Icon =
    categorySlug === "dji"
      ? Camera
      : categorySlug === "fitness"
      ? Watch
      : categorySlug === "accessories"
      ? Headphones
      : label.toLowerCase().includes("mac")
      ? Laptop
      : Smartphone;

  return (
    <div
      className={cn(
        "relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-card border border-border",
        showPhoto ? "bg-[var(--photo-bg)]" : "bg-surface",
        className
      )}
    >
      {showPhoto ? (
        // eslint-disable-next-line @next/next/no-img-element -- static export: plain <img> for product photos
        <img
          src={imageUrl}
          alt={label}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(imageUrl)}
          className="h-full w-full object-contain p-[8%]"
        />
      ) : (
        <Icon className="h-12 w-12 text-foreground-muted" strokeWidth={1.25} aria-label={label} />
      )}
    </div>
  );
}
