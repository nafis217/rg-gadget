"use client";

import React from "react";
import Link from "next/link";
import { useStore } from "@/components/providers/store-provider";
import { CatalogStatus, useCatalogPending } from "@/components/storefront/catalog-status";
import { formatPhp } from "@/lib/currency";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function WishlistPage() {
  const { products, wishlist, toggleWishlist, addToCart } = useStore();
  const pending = useCatalogPending();
  const items = products.filter((p) => wishlist.includes(p.id));

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-heading text-3xl font-bold">Your Wishlist</h1>
      {pending ? (
        <CatalogStatus />
      ) : items.length === 0 ? (
        <Card className="mt-6 p-10 text-center">
          <p className="text-sm text-foreground-muted">Your wishlist is empty.</p>
          <Link href="/shop" className="mt-4 inline-block"><Button>Explore Gadgets</Button></Link>
        </Card>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((p) => (
            <Card key={p.id} className="p-5">
              <h2 className="font-heading text-lg font-bold">{p.name}</h2>
              <p className="tabular-price mt-1 text-xl font-bold">{formatPhp(p.variants[0].pricePhp)}</p>
              <div className="mt-4 flex gap-2">
                <Button size="sm" onClick={() => addToCart(p, p.variants[0])}>Add to Cart</Button>
                <Button size="sm" variant="secondary" onClick={() => toggleWishlist(p.id)}>Remove</Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

