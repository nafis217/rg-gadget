"use client";

import React from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { useStore } from "@/components/providers/store-provider";
import { CatalogStatus, useCatalogPending } from "@/components/storefront/catalog-status";
import { formatPhp } from "@/lib/currency";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function ComparePage() {
  const { products, compareIds, toggleCompare, addToCart } = useStore();
  const pending = useCatalogPending();
  const items = products.filter((p) => compareIds.includes(p.id));

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-3xl font-bold">Compare Gadgets (Up to 4)</h1>
          <p className="mt-1 text-sm text-foreground-muted">Side-by-side specs and PHP pricing.</p>
        </div>
        <Link href="/shop">
          <Button variant="secondary" size="sm">Add More</Button>
        </Link>
      </div>

      {pending ? (
        <CatalogStatus />
      ) : items.length === 0 ? (
        <Card className="mt-8 p-10 text-center">
          <p className="font-heading text-lg font-semibold">No gadgets selected for comparison.</p>
          <p className="mt-1 text-sm text-foreground-muted">Click the compare icon on any product in the shop.</p>
          <Link href="/shop" className="mt-4 inline-block"><Button>Browse Shop</Button></Link>
        </Card>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((p) => {
            const v = p.variants[0];
            return (
              <Card key={p.id} className="relative p-5">
                <button
                  type="button"
                  onClick={() => toggleCompare(p.id)}
                  className="absolute right-3 top-3 rounded-pill p-1 hover:bg-surface"
                  aria-label="Remove from compare"
                >
                  <X className="h-4 w-4" />
                </button>
                <span className="text-xs font-semibold text-[var(--accent)]">{p.brandName}</span>
                <h2 className="mt-1 font-heading text-lg font-bold">{p.name}</h2>
                <p className="tabular-price mt-2 text-xl font-bold">{formatPhp(v.pricePhp)}</p>
                <dl className="mt-4 space-y-2 border-t border-border pt-3 text-xs">
                  {p.specs.map((s) => (
                    <div key={s.key} className="flex justify-between gap-2">
                      <dt className="text-foreground-muted">{s.key}</dt>
                      <dd className="text-right font-mono font-semibold">{s.value}</dd>
                    </div>
                  ))}
                </dl>
                <Button size="sm" className="mt-5 w-full" onClick={() => addToCart(p, v)}>
                  Add to Cart
                </Button>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

