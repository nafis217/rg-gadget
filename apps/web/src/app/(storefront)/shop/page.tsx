"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { LayoutGrid, List, Heart, GitCompareArrows } from "lucide-react";
import { useStore } from "@/components/providers/store-provider";
import { CatalogStatus, useCatalogPending } from "@/components/storefront/catalog-status";
import { useTheme } from "@/components/providers/theme-provider";
import { CATEGORIES } from "@/lib/catalog-data";
import { formatPhp } from "@/lib/currency";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ProductVisual } from "@/components/orbit/product-visual";

function ShopContent() {
  const searchParams = useSearchParams();
  const { setZone } = useTheme();
  const { products, addToCart, toggleWishlist, wishlist, toggleCompare, compareIds } = useStore();

  // The URL's ?category= wins whenever it changes (e.g. header links); the dropdown overrides it locally.
  const urlCategory = searchParams.get("category") || "all";
  const [categoryChoice, setCategoryChoice] = useState({ url: urlCategory, value: urlCategory });
  const category = categoryChoice.url === urlCategory ? categoryChoice.value : urlCategory;
  const setCategory = (value: string) => setCategoryChoice({ url: urlCategory, value });
  const [brand, setBrand] = useState(searchParams.get("brand") || "all");
  const [condition, setCondition] = useState("all");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState(120000);
  const [sort, setSort] = useState("featured");
  const [view, setView] = useState<"grid" | "list">("grid");

  useEffect(() => {
    const matched = CATEGORIES.find((c) => c.slug === category);
    setZone(matched ? matched.zone : "default");
  }, [category, setZone]);

  const catalogReady = !useCatalogPending();
  const filtered = products
    .filter((p) => (category === "all" ? true : p.categorySlug === category))
    .filter((p) => (brand === "all" ? true : p.brandSlug === brand))
    .filter((p) => (condition === "all" ? true : p.condition === condition))
    .filter((p) => (inStockOnly ? p.variants.some((v) => v.stock > 0) : true))
    .filter((p) => p.variants.some((v) => v.pricePhp <= maxPrice))
    .sort((a, b) => {
      if (sort === "price_asc") return a.variants[0].pricePhp - b.variants[0].pricePhp;
      if (sort === "price_desc") return b.variants[0].pricePhp - a.variants[0].pricePhp;
      return 0;
    });

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
        <div>
          <h1 className="font-heading text-3xl font-bold">Shop All Gadgets</h1>
          <p className="mt-1 text-sm text-foreground-muted">
            Showing {filtered.length} product{filtered.length === 1 ? "" : "s"} · Prices in PHP
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort products"
            className="h-10 rounded-input border border-border bg-surface-2 px-3 text-sm"
          >
            <option value="featured">Featured</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
          <Button variant={view === "grid" ? "primary" : "secondary"} size="icon" onClick={() => setView("grid")} aria-label="Grid view">
            <LayoutGrid className="h-4 w-4" />
          </Button>
          <Button variant={view === "list" ? "primary" : "secondary"} size="icon" onClick={() => setView("list")} aria-label="List view">
            <List className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Filters */}
        <aside className="space-y-5 rounded-card border border-border bg-surface-2 p-5 lg:col-span-3 lg:self-start">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider">Category</label>
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                const m = CATEGORIES.find((c) => c.slug === e.target.value);
                setZone(m ? m.zone : "default");
              }}
              className="h-10 w-full rounded-input border border-border bg-surface px-3 text-sm"
            >
              <option value="all">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider">Brand</label>
            <select
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="h-10 w-full rounded-input border border-border bg-surface px-3 text-sm"
            >
              <option value="all">All Brands</option>
              <option value="apple">Apple</option>
              <option value="dji">DJI</option>
              <option value="garmin">Garmin</option>
              <option value="insta360">Insta360</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider">Condition</label>
            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
              className="h-10 w-full rounded-input border border-border bg-surface px-3 text-sm"
            >
              <option value="all">Any Condition</option>
              <option value="BrandNew">Brand New</option>
              <option value="OpenBox">Open Box</option>
              <option value="PreOwned">Pre-Owned</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 flex justify-between text-xs font-semibold">
              <span>Max Price</span>
              <span className="tabular-price">{formatPhp(maxPrice)}</span>
            </label>
            <input
              type="range"
              min={10000}
              max={120000}
              step={5000}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
            />
            In stock only
          </label>
        </aside>

        {/* Results */}
        <div className={`lg:col-span-9 ${view === "grid" ? "grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3" : "space-y-4"}`}>
          <CatalogStatus />
          {catalogReady && filtered.length === 0 && (
            <p className="text-sm text-foreground-muted">No products match these filters.</p>
          )}
          {filtered.map((p) => {
            const v = p.variants[0];
            return (
              <Card key={p.id} className={`p-4 ${view === "list" ? "flex flex-col gap-4 sm:flex-row sm:items-center" : "flex flex-col justify-between"}`}>
                <div className={view === "list" ? "w-full sm:w-44 shrink-0" : ""}>
                  <ProductVisual label={p.imageLabel} imageUrl={p.imageUrl} categorySlug={p.categorySlug} glowHex={v.backdropHex} />
                </div>
                <div className="mt-3 flex flex-1 flex-col justify-between sm:mt-0">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--accent)]">{p.brandName}</span>
                      <div className="flex gap-1">
                        {p.isPreOrder && <Badge variant="amber">Pre-Order</Badge>}
                        {p.isFlashDeal && <Badge variant="amber">Flash</Badge>}
                      </div>
                    </div>
                    <Link href={`/product?slug=${encodeURIComponent(p.slug)}`}>
                      <h2 className="mt-1 font-heading text-lg font-bold hover:underline">{p.name}</h2>
                    </Link>
                    <p className="mt-1 text-xs text-foreground-muted">{p.tagline}</p>
                    <p className="tabular-price mt-2 text-xl font-bold">{formatPhp(v.pricePhp)}</p>
                  </div>
                  <div className="mt-4 flex items-center gap-2">
                    <Button variant="primary" size="sm" className="flex-1" onClick={() => addToCart(p, v)}>
                      {p.isPreOrder ? "Pre-Order" : "Add to Cart"}
                    </Button>
                    <Button
                      variant={wishlist.includes(p.id) ? "amber" : "secondary"}
                      size="icon"
                      onClick={() => toggleWishlist(p.id)}
                      aria-label="Toggle wishlist"
                    >
                      <Heart className="h-4 w-4" />
                    </Button>
                    <Button
                      variant={compareIds.includes(p.id) ? "primary" : "secondary"}
                      size="icon"
                      onClick={() => toggleCompare(p.id)}
                      aria-label="Toggle compare"
                    >
                      <GitCompareArrows className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-12 text-sm text-foreground-muted">Loading catalog...</div>}>
      <ShopContent />
    </Suspense>
  );
}

