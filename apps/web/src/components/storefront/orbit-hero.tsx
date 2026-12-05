"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { formatPhp, formatInstallment } from "@/lib/currency";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ProductVisual } from "@/components/orbit/product-visual";
import { useStore } from "@/components/providers/store-provider";

const HERO_COUNT = 4;

export function OrbitHero() {
  const [activeIndex, setActiveIndex] = useState(0);
  const { addToCart, products, catalogStatus } = useStore();

  // The newest published products orbit the hero.
  const heroProducts = products.slice(0, HERO_COUNT);
  if (heroProducts.length === 0) return <HeroPlaceholder loading={catalogStatus === "loading"} />;

  const activeProduct = heroProducts[Math.min(activeIndex, heroProducts.length - 1)];
  const activeVariant = activeProduct.variants[0];

  return (
    <section className="relative overflow-hidden py-12 sm:py-16 lg:py-20">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        {/* Left Copy */}
        <div className="lg:col-span-6">
          <Badge variant="default" className="mb-4">New arrival</Badge>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeProduct.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              <h1 className="font-heading text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
                {activeProduct.name}
              </h1>
              <p className="mt-4 max-w-xl text-base text-foreground-muted sm:text-lg">
                {activeProduct.tagline}
              </p>

              <div className="mt-6 flex flex-wrap items-baseline gap-4">
                <span className="tabular-price text-3xl font-bold sm:text-4xl">
                  {formatPhp(activeVariant.pricePhp)}
                </span>
                {activeVariant.compareAtPhp && (
                  <span className="tabular-price text-base text-foreground-muted line-through">
                    {formatPhp(activeVariant.compareAtPhp)}
                  </span>
                )}
              </div>
              <p className="tabular-price mt-1 text-sm text-foreground-muted">
                As low as {formatInstallment(activeVariant.pricePhp, 12)}
              </p>
            </motion.div>
          </AnimatePresence>

          <div className="mt-8 flex flex-wrap gap-3">
            <Button
              variant="primary"
              size="lg"
              onClick={() => addToCart(activeProduct, activeVariant)}
            >
              Add to Cart <ArrowRight className="h-4 w-4" />
            </Button>
            <Link href={`/product?slug=${encodeURIComponent(activeProduct.slug)}`}>
              <Button variant="secondary" size="lg">
                View Specs
              </Button>
            </Link>
          </div>
        </div>

        {/* Right: featured product photo with a simple picker below */}
        <div className="lg:col-span-6">
          <motion.div
            key={activeProduct.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
            className="mx-auto max-w-md"
          >
            <ProductVisual
              label={activeProduct.imageLabel}
              imageUrl={activeProduct.imageUrl}
              categorySlug={activeProduct.categorySlug}
            />
          </motion.div>
          {heroProducts.length > 1 && (
            <div className="mx-auto mt-4 grid max-w-md grid-cols-4 gap-2" role="tablist" aria-label="Featured products">
              {heroProducts.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={p.id === activeProduct.id}
                  aria-label={p.name}
                  onClick={() => setActiveIndex(idx)}
                  className={`overflow-hidden rounded-input border transition ${
                    p.id === activeProduct.id ? "border-[var(--accent)]" : "border-border opacity-70 hover:opacity-100"
                  }`}
                >
                  <ProductVisual label={p.imageLabel} imageUrl={p.imageUrl} categorySlug={p.categorySlug} className="rounded-none border-0" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function HeroPlaceholder({ loading }: { loading: boolean }) {
  return (
    <section className="relative overflow-hidden py-12 sm:py-16 lg:py-20" aria-busy={loading}>
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        <div className="lg:col-span-6">
          <Badge variant="default" className="mb-4">RG Gadget</Badge>
          <h1 className="font-heading text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
            Gadgets, delivered nationwide.
          </h1>
          <p className="mt-4 max-w-xl text-base text-foreground-muted sm:text-lg">
            {loading ? "Loading today's featured gadgets…" : "New arrivals are on their way. Browse the shop in the meantime."}
          </p>
          <Link href="/shop" className="mt-8 inline-block">
            <Button variant="primary" size="lg">
              Browse the Shop <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
        <div className="relative flex items-center justify-center lg:col-span-6">
          <div className={`mx-auto aspect-square w-full max-w-md rounded-card border border-border bg-surface-2 ${loading ? "animate-pulse" : ""}`} />
        </div>
      </div>
    </section>
  );
}
