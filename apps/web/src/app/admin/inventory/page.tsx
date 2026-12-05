"use client";

import React from "react";
import { useStore } from "@/components/providers/store-provider";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function AdminInventoryPage() {
  const { products, setProducts } = useStore();

  const adjustStock = (productId: string, variantId: string, delta: number) => {
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId
          ? {
              ...p,
              variants: p.variants.map((v) =>
                v.id === variantId ? { ...v, stock: Math.max(0, v.stock + delta) } : v
              ),
            }
          : p
      )
    );
  };

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-bold">Inventory by Location (MNL-MAIN)</h1>
      <Card className="p-5">
        <div className="space-y-3">
          {products.flatMap((p) =>
            p.variants.map((v) => (
              <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 rounded-input border border-border p-3.5 text-sm">
                <div>
                  <span className="font-semibold">{p.name}</span> · <span className="text-foreground-muted">{v.title}</span>
                  <div className="font-mono text-xs text-foreground-muted">{v.sku}</div>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="secondary" onClick={() => adjustStock(p.id, v.id, -1)}>-1</Button>
                  <span className="tabular-price w-10 text-center font-bold">{v.stock}</span>
                  <Button size="sm" variant="secondary" onClick={() => adjustStock(p.id, v.id, 1)}>+1</Button>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}

