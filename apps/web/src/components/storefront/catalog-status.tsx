"use client";

import React from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { useStore } from "@/components/providers/store-provider";
import { Button } from "@/components/ui/button";

/**
 * Loading / error placeholder while the live catalog is fetched from the API.
 * Returns null once products are available, so pages can render `<CatalogStatus /> ?? content`.
 */
export function CatalogStatus() {
  const { catalogStatus, products, reloadCatalog } = useStore();
  if (products.length > 0 || catalogStatus === "ready") return null;
  if (catalogStatus === "error") {
    return (
      <div role="alert" className="mt-6 flex items-center justify-between gap-3 rounded-card border border-danger/40 bg-danger/10 p-4 text-sm text-danger">
        <span className="flex items-center gap-2"><AlertTriangle className="h-4 w-4" /> We couldn’t load products. Please check your connection.</span>
        <Button size="sm" variant="secondary" onClick={reloadCatalog}>Retry</Button>
      </div>
    );
  }
  return (
    <p role="status" className="mt-6 flex items-center gap-2 text-sm text-foreground-muted">
      <Loader2 className="h-4 w-4 animate-spin" /> Loading products…
    </p>
  );
}

/** True while the catalog has not loaded yet (so empty lists shouldn't claim "nothing here"). */
export function useCatalogPending() {
  const { catalogStatus, products } = useStore();
  return products.length === 0 && catalogStatus !== "ready";
}
