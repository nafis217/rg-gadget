"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck, Lock, Truck, CreditCard, Headphones, Flame, ArrowRight, ArrowUpRight,
  GitCompareArrows, RefreshCw, Activity, Sparkles, ChevronDown, Smartphone, Camera
} from "lucide-react";
import { OrbitHero } from "@/components/storefront/orbit-hero";
import { DjiScrollStory } from "@/components/storefront/dji-scroll-story";
import { useTheme } from "@/components/providers/theme-provider";
import { useStore } from "@/components/providers/store-provider";
import { CATEGORIES, FAQS } from "@/lib/catalog-data";
import { formatPhp } from "@/lib/currency";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProductVisual } from "@/components/orbit/product-visual";

function useCountdown(targetIso?: string) {
  const [label, setLabel] = useState("00:00:00");
  useEffect(() => {
    if (!targetIso) return;
    const update = () => {
      const diff = Math.max(0, new Date(targetIso).getTime() - Date.now());
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setLabel(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`);
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [targetIso]);
  return label;
}

export default function HomePage() {
  const { setZone } = useTheme();
  const { products, addToCart, setQuickViewProduct, sections, catalogStatus, reloadCatalog } = useStore();

  // Quiz state
  const [quizBudget, setQuizBudget] = useState<number>(100000);
  const [quizUse, setQuizUse] = useState<string>("all");
  const [quizBrand, setQuizBrand] = useState<string>("all");

  // FAQ state
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const flashDeals = products.filter((p) => p.isFlashDeal);
  const firstFlashTimer = useCountdown(flashDeals[0]?.flashEndsAt);

  const quizMatches = products
    .filter((p) => p.variants[0].pricePhp <= quizBudget)
    .filter((p) => (quizUse === "all" ? true : p.categorySlug === quizUse))
    .filter((p) => (quizBrand === "all" ? true : p.brandSlug === quizBrand))
    .slice(0, 3);

  // Homepage blocks, keyed by the section keys managed in Admin → Storefront Builder.
  const sectionContent: Record<string, React.ReactNode> = {
    hero_orbit: (
      <>
          {/* 3. Orbit Hero */}
          <OrbitHero />
      </>
    ),
    category_bento: (
      <>
          {/* 4. Category Tiles Bento Grid */}
          <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
            <div className="mb-6 flex items-end justify-between">
              <div>
                <h2 className="font-heading text-2xl font-bold sm:text-3xl">Shop by Category</h2>
                <p className="mt-1 text-sm text-foreground-muted">
                  Apple, DJI, wearables and accessories.
                </p>
              </div>
              <Link href="/shop" className="text-sm font-semibold text-[var(--accent)] hover:underline">
                View all →
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {CATEGORIES.map((c, idx) => {
                const Icon =
                  c.slug === "apple"
                    ? Smartphone
                    : c.slug === "dji"
                    ? Camera
                    : c.slug === "fitness"
                    ? Activity
                    : Headphones;
                const glowToken =
                  c.zone === "dji"
                    ? "var(--aqua)"
                    : c.zone === "fitness"
                    ? "var(--lime)"
                    : c.zone === "apple"
                    ? "var(--violet)"
                    : "var(--violet-soft)";
                const spanClass =
                  idx === 0
                    ? "sm:col-span-2 lg:col-span-2 lg:row-span-2"
                    : idx === 1
                    ? "sm:col-span-2 lg:col-span-2"
                    : "";

                return (
                  <Link
                    key={c.slug}
                    href={`/shop?category=${c.slug}`}
                    onClick={() => setZone(c.zone)}
                    className={`group relative flex flex-col justify-between overflow-hidden rounded-card border border-border bg-surface-2 p-6 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-[var(--accent)] hover:shadow-orbit ${spanClass}`}
                  >
                    <div
                      className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full opacity-15 blur-2xl transition-opacity duration-300 group-hover:opacity-30"
                      style={{ background: glowToken }}
                    />

                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <Badge variant={c.zone === "dji" ? "aqua" : c.zone === "fitness" ? "lime" : "violet"}>
                          {c.count} items
                        </Badge>
                        <span className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface transition-colors group-hover:border-[var(--accent)]">
                          <Icon className="h-4 w-4 text-[var(--accent)]" />
                        </span>
                      </div>

                      <h3 className={`mt-5 font-heading font-bold group-hover:text-[var(--accent)] ${idx === 0 ? "text-2xl sm:text-3xl" : "text-xl"}`}>
                        {c.name}
                      </h3>
                      <p className="mt-1.5 max-w-sm text-sm text-foreground-muted">{c.desc}</p>
                    </div>

                    <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
                      <span className="tabular-price text-sm font-semibold">
                        From {formatPhp(c.fromPhp)}
                      </span>
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-surface text-foreground-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--accent)]">
                        <ArrowUpRight className="h-4 w-4" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
      </>
    ),
    trust_strip: (
      <>
          {/* 5. Trust Strip */}
          <section className="border-y border-border bg-surface-2/60 py-6">
            <div className="mx-auto grid max-w-7xl grid-cols-2 gap-4 px-4 sm:grid-cols-3 lg:grid-cols-5 lg:px-8">
              {[
                { icon: ShieldCheck, title: "Store Warranty", sub: "Warranty claims supported" },
                { icon: Lock, title: "Secure Checkout", sub: "Cash on Delivery & Bank Transfer" },
                { icon: Truck, title: "Nationwide Delivery", sub: "J&T, LBC, Ninja Van, Lalamove" },
                { icon: CreditCard, title: "Order Tracking", sub: "Track any order online" },
                { icon: Headphones, title: "Local Support", sub: "Based in the Philippines" },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-surface border border-border">
                      <Icon className="h-4 w-4 text-[var(--accent)]" />
                    </div>
                    <div>
                      <div className="font-heading text-xs font-semibold sm:text-sm">{item.title}</div>
                      <div className="text-[11px] text-foreground-muted">{item.sub}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
      </>
    ),
    flash_deals: (
      <>
          {/* 6. Flash Deals */}
          <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Badge variant="amber">
                  <Flame className="h-3.5 w-3.5" /> Sulit Flash Deals
                </Badge>
                <span className="tabular-price rounded-pill bg-ink px-3 py-1 text-xs font-bold text-amber">
                  Ends in {firstFlashTimer}
                </span>
              </div>
              <Link href="/shop?deals=true" className="text-sm font-semibold text-[var(--accent)]">
                All deals →
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {flashDeals.map((p) => {
                const v = p.variants[0];
                const pct = p.flashCap ? Math.round(((p.flashSold || 0) / p.flashCap) * 100) : 50;
                return (
                  <Card key={p.id} orbit className="overflow-hidden p-5">
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-12">
                      <div className="sm:col-span-5">
                        <ProductVisual label={p.imageLabel} imageUrl={p.imageUrl} categorySlug={p.categorySlug} glowHex={v.backdropHex} />
                      </div>
                      <div className="flex flex-col justify-between sm:col-span-7">
                        <div>
                          <span className="text-xs font-semibold text-[var(--accent)]">{p.brandName}</span>
                          <Link href={`/product?slug=${encodeURIComponent(p.slug)}`}>
                            <h3 className="mt-1 font-heading text-xl font-bold hover:underline">{p.name}</h3>
                          </Link>
                          <div className="mt-2 flex items-baseline gap-2.5">
                            <span className="tabular-price text-2xl font-bold">{formatPhp(v.pricePhp)}</span>
                            {v.compareAtPhp && (
                              <span className="tabular-price text-sm text-foreground-muted line-through">
                                {formatPhp(v.compareAtPhp)}
                              </span>
                            )}
                          </div>
                          <div className="mt-4">
                            <div className="flex justify-between text-xs text-foreground-muted">
                              <span>Claimed: {p.flashSold}/{p.flashCap}</span>
                              <span>{pct}%</span>
                            </div>
                            <div className="mt-1 h-2 w-full overflow-hidden rounded-pill bg-border">
                              <div className="h-full rounded-pill bg-amber" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        </div>
                        <div className="mt-5 flex gap-2">
                          <Button variant="primary" size="sm" onClick={() => addToCart(p, v)}>
                            Add to Cart
                          </Button>
                          <Button variant="secondary" size="sm" onClick={() => setQuickViewProduct(p)}>
                            Quick View
                          </Button>
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </section>
      </>
    ),
    new_arrivals: (
      <>
          {/* 7. New Arrivals & Pre-Orders Carousel */}
          <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
            <div className="mb-6 flex items-end justify-between">
              <div>
                <h2 className="font-heading text-2xl font-bold sm:text-3xl">New Arrivals & Pre-Orders</h2>
                <p className="mt-1 text-sm text-foreground-muted">Fresh drops ready to ship or reserve.</p>
              </div>
              <Link href="/shop" className="text-sm font-semibold text-[var(--accent)]">Browse shop →</Link>
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {products.slice(0, 4).map((p) => {
                const v = p.variants[0];
                return (
                  <Card key={p.id} className="group flex flex-col justify-between p-4 hover:border-[var(--accent)]">
                    <div>
                      <ProductVisual label={p.imageLabel} imageUrl={p.imageUrl} categorySlug={p.categorySlug} glowHex={v.backdropHex} />
                      <div className="mt-3 flex items-center justify-between">
                        <span className="text-xs font-medium text-foreground-muted">{p.brandName}</span>
                        {p.isPreOrder && <Badge variant="amber">Pre-Order</Badge>}
                      </div>
                      <Link href={`/product?slug=${encodeURIComponent(p.slug)}`}>
                        <h3 className="mt-1 font-heading text-base font-bold group-hover:text-[var(--accent)]">
                          {p.name}
                        </h3>
                      </Link>
                      <p className="tabular-price mt-1 text-lg font-bold">{formatPhp(v.pricePhp)}</p>
                    </div>
                    <div className="mt-4 flex gap-2">
                      <Button variant="primary" size="sm" className="flex-1" onClick={() => addToCart(p, v)}>
                        {p.isPreOrder ? "Pre-Order" : "Add"}
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => setQuickViewProduct(p)}>
                        View
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          </section>
      </>
    ),
    dji_story: (
      <>
          {/* 8. DJI Cinematic Scroll Story */}
          <DjiScrollStory />
      </>
    ),
    fitness_zone: (
      <>
          {/* 9. Fitness Zone (Ink + Lime) */}
          <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
            <div className="rounded-card bg-ink p-8 text-white sm:p-12">
              <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
                <div className="lg:col-span-6">
                  <Badge variant="lime">
                    <Activity className="h-3.5 w-3.5" /> Fitness Zone
                  </Badge>
                  <h2 className="mt-4 font-heading text-3xl font-bold sm:text-4xl">
                    Track every kilometer, split, and recovery score.
                  </h2>
                  <p className="mt-3 text-sm text-muted-dark sm:text-base">
                    GPS running watches, multisport wearables, and recovery trackers tuned for Philippine road & trail athletes.
                  </p>
                  <Link href="/shop?category=fitness" onClick={() => setZone("fitness")} className="mt-6 inline-block">
                    <Button className="bg-lime text-ink hover:brightness-105">
                      Enter Fitness Zone <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
                <div className="grid grid-cols-3 gap-4 lg:col-span-6">
                  {[
                    { val: "13d", label: "Max Battery" },
                    { val: "5 ATM", label: "Swim Rated" },
                    { val: "Dual", label: "Band GPS" },
                  ].map((stat) => (
                    <div key={stat.label} className="rounded-card border border-lime/25 bg-ink-2 p-5 text-center">
                      <div className="tabular-price font-heading text-2xl font-bold text-lime sm:text-4xl">
                        {stat.val}
                      </div>
                      <div className="mt-1 text-xs text-muted-dark">{stat.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
      </>
    ),
    gadget_quiz: (
      <>
          {/* 10. "Find my gadget" Quiz */}
          <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
            <Card orbit className="p-6 sm:p-10">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <Badge variant="violet"><Sparkles className="h-3.5 w-3.5" /> Find My Gadget</Badge>
                  <h2 className="mt-2 font-heading text-2xl font-bold sm:text-3xl">
                    Match your budget & use case in seconds
                  </h2>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold">Max Budget (PHP)</label>
                  <select
                    value={quizBudget}
                    onChange={(e) => setQuizBudget(Number(e.target.value))}
                    className="h-11 w-full rounded-input border border-border bg-surface px-3 text-sm"
                  >
                    <option value={30000}>Up to ₱30,000</option>
                    <option value={65000}>Up to ₱65,000</option>
                    <option value={100000}>Up to ₱100,000+</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold">Primary Use</label>
                  <select
                    value={quizUse}
                    onChange={(e) => setQuizUse(e.target.value)}
                    className="h-11 w-full rounded-input border border-border bg-surface px-3 text-sm"
                  >
                    <option value="all">Any Category</option>
                    <option value="apple">Work & Everyday (Apple)</option>
                    <option value="dji">Aerial & Cinema (DJI)</option>
                    <option value="fitness">Running & Fitness</option>
                    <option value="accessories">Action & Audio</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold">Preferred Brand</label>
                  <select
                    value={quizBrand}
                    onChange={(e) => setQuizBrand(e.target.value)}
                    className="h-11 w-full rounded-input border border-border bg-surface px-3 text-sm"
                  >
                    <option value="all">All Brands</option>
                    <option value="apple">Apple</option>
                    <option value="dji">DJI</option>
                    <option value="garmin">Garmin</option>
                    <option value="insta360">Insta360</option>
                  </select>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                {quizMatches.length === 0 ? (
                  <p className="col-span-3 text-sm text-foreground-muted">
                    No exact matches for those filters — try raising your budget or selecting All Brands.
                  </p>
                ) : (
                  quizMatches.map((m) => (
                    <Link
                      key={m.id}
                      href={`/product?slug=${encodeURIComponent(m.slug)}`}
                      className="rounded-card border border-border bg-surface p-4 transition hover:border-[var(--accent)]"
                    >
                      <div className="text-xs font-semibold text-[var(--accent)]">{m.brandName}</div>
                      <div className="mt-1 font-heading font-bold">{m.name}</div>
                      <div className="tabular-price mt-1 text-sm font-semibold">
                        {formatPhp(m.variants[0].pricePhp)}
                      </div>
                    </Link>
                  ))
                )}
              </div>
            </Card>
          </section>
      </>
    ),
    reviews_faq: (
      <>
          {/* 11. Compare Teaser, Trade-In Teaser, Reviews, Brands & FAQ */}
          <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <Card className="p-6">
                <GitCompareArrows className="h-7 w-7 text-[var(--accent)]" />
                <h3 className="mt-3 font-heading text-xl font-bold">Compare Up to 4 Gadgets</h3>
                <p className="mt-1 text-sm text-foreground-muted">
                  Put chips, displays, battery life, and PHP pricing side by side before you decide.
                </p>
                <Link href="/compare" className="mt-4 inline-block">
                  <Button variant="secondary" size="sm">Open Compare</Button>
                </Link>
              </Card>
              <Card className="p-6">
                <RefreshCw className="h-7 w-7 text-[var(--accent)]" />
                <h3 className="mt-3 font-heading text-xl font-bold">Trade In Your Current Device</h3>
                <p className="mt-1 text-sm text-foreground-muted">
                  Submit your iPhone, MacBook, or DJI gear details for a transparent peso valuation.
                </p>
                <Link href="/trade-in" className="mt-4 inline-block">
                  <Button variant="secondary" size="sm">Request Valuation</Button>
                </Link>
              </Card>
            </div>

            {/* Real Customer Reviews Only */}
            <div className="mt-12 rounded-card border border-border bg-surface-2 p-6">
              <h3 className="font-heading text-xl font-bold">Verified Customer Reviews</h3>
              <p className="mt-1 text-sm text-foreground-muted">
                We publish only verified buyer reviews moderated in Admin. Be the first to share your experience after your order arrives.
              </p>
            </div>

            {/* Brands */}
            <div className="mt-10 flex flex-wrap items-center justify-center gap-4 text-sm font-heading font-semibold text-foreground-muted">
              {["Apple", "DJI", "Garmin", "Insta360"].map((b) => (
                <Link
                  key={b}
                  href={`/shop?brand=${b.toLowerCase()}`}
                  className="rounded-pill border border-border bg-surface-2 px-5 py-2 hover:border-[var(--accent)] hover:text-foreground"
                >
                  {b}
                </Link>
              ))}
            </div>

            {/* FAQ */}
            <div className="mt-12">
              <h2 className="mb-4 font-heading text-2xl font-bold">Frequently Asked Questions</h2>
              <div className="space-y-2.5">
                {FAQS.map((item, idx) => (
                  <div key={item.q} className="rounded-card border border-border bg-surface-2">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                      className="flex w-full items-center justify-between px-5 py-4 text-left font-heading text-sm font-semibold sm:text-base"
                    >
                      <span>{item.q}</span>
                      <ChevronDown className={`h-4 w-4 transition-transform ${openFaq === idx ? "rotate-180" : ""}`} />
                    </button>
                    {openFaq === idx && (
                      <div className="border-t border-border px-5 py-3 text-sm text-foreground-muted">
                        {item.a}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
      </>
    ),
  };

  const layout = sections.length > 0 ? sections : Object.keys(sectionContent).map((key) => ({ key, visible: true }));

  return (
    <div>
      {catalogStatus === "error" && (
        <div role="alert" className="mx-auto mt-4 flex max-w-7xl items-center justify-between gap-3 rounded-card border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          <span>We couldn&apos;t load products right now.</span>
          <Button size="sm" variant="secondary" onClick={reloadCatalog}>Try again</Button>
        </div>
      )}
      {layout
        .filter((section) => section.visible && sectionContent[section.key])
        .map((section) => (
          <React.Fragment key={section.key}>{sectionContent[section.key]}</React.Fragment>
        ))}
    </div>
  );
}

