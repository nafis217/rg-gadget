"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Sparkles } from "lucide-react";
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
  const satellites = heroProducts.filter((p) => p.id !== activeProduct.id);

  return (
    <section className="relative overflow-hidden py-12 sm:py-16 lg:py-20">
      {/* Subtle variant backdrop glow */}
      <div
        className="pointer-events-none absolute right-0 top-1/2 h-[420px] w-[420px] -translate-y-1/2 rounded-full opacity-20 blur-3xl transition-colors duration-500"
        style={{ background: activeVariant.backdropHex }}
      />

      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        {/* Left Copy */}
        <div className="lg:col-span-6">
          <Badge variant="violet" className="mb-4">
            <Sparkles className="h-3.5 w-3.5" /> Your tech, in orbit.
          </Badge>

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
                <span
                  className="tabular-price text-3xl font-bold sm:text-4xl"
                  style={{ color: activeVariant.backdropHex === "#C6F432" ? "var(--accent)" : undefined }}
                >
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
              Add to Orbit Cart <ArrowRight className="h-4 w-4" />
            </Button>
            <Link href={`/product?slug=${encodeURIComponent(activeProduct.slug)}`}>
              <Button variant="secondary" size="lg">
                View Specs
              </Button>
            </Link>
          </div>
        </div>

        {/* Right Orbit Ring */}
        <div className="relative flex items-center justify-center lg:col-span-6">
          <div className="relative flex h-[320px] w-[320px] items-center justify-center sm:h-[400px] sm:w-[400px]">
            {/* Outer gradient ring */}
            <div className="orbit-border absolute inset-0 rounded-full opacity-80" />
            <div className="absolute inset-8 rounded-full border border-dashed border-border" />

            {/* Center Featured Product */}
            <motion.div
              key={activeProduct.id}
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="z-10 w-44 sm:w-52"
            >
              <ProductVisual
                label={activeProduct.imageLabel}
                imageUrl={activeProduct.imageUrl}
                categorySlug={activeProduct.categorySlug}
                glowHex={activeVariant.backdropHex}
              />
            </motion.div>

            {/* Circling Satellites */}
            {satellites.map((sat, idx) => {
              const angleDeg = idx * (360 / satellites.length) - 35;
              const rad = (angleDeg * Math.PI) / 180;
              const radiusPct = 48;
              const left = `${50 + radiusPct * Math.cos(rad)}%`;
              const top = `${50 + radiusPct * Math.sin(rad)}%`;
              const origIndex = heroProducts.findIndex((p) => p.id === sat.id);

              return (
                <button
                  key={sat.id}
                  type="button"
                  onClick={() => setActiveIndex(origIndex)}
                  style={{ left, top }}
                  className="glass-surface absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-pill border border-border px-3 py-1.5 text-left shadow-soft transition-transform duration-200 hover:scale-105 hover:border-[var(--accent)]"
                >
                  <span className="block max-w-[110px] truncate font-heading text-xs font-semibold">
                    {sat.name}
                  </span>
                  <span className="tabular-price block text-[11px] text-foreground-muted">
                    {formatPhp(sat.variants[0].pricePhp)}
                  </span>
                </button>
              );
            })}
          </div>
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
          <Badge variant="violet" className="mb-4">
            <Sparkles className="h-3.5 w-3.5" /> Your tech, in orbit.
          </Badge>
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
          <div className={`orbit-border h-[320px] w-[320px] rounded-full opacity-60 sm:h-[400px] sm:w-[400px] ${loading ? "animate-pulse" : ""}`} />
        </div>
      </div>
    </section>
  );
}
