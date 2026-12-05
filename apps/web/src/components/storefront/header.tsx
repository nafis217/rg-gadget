"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Search, Heart, GitCompareArrows, ShoppingBag, User, Sun, Moon, ChevronDown, X, ShieldCheck
} from "lucide-react";
import { OrbitLogo } from "@/components/orbit/orbit-logo";
import { useTheme } from "@/components/providers/theme-provider";
import { useStore } from "@/components/providers/store-provider";
import { CATEGORIES } from "@/lib/catalog-data";
import { formatPhp } from "@/lib/currency";
import { Button } from "@/components/ui/button";

const DEFAULT_ANNOUNCEMENTS = [
  "Free nationwide shipping on orders ₱5,000+ · Sulit deals daily!",
  "GCash, Maya, QR Ph, Cards & COD (up to ₱25,000) accepted",
  "Same-day Lalamove / Grab delivery available in Metro Manila",
];

export function StorefrontHeader() {
  const { mode, toggleMode, setZone } = useTheme();
  const { cartCount, setCartOpen, wishlist, compareIds, products, announcements: liveAnnouncements } = useStore();
  const announcements = liveAnnouncements.length > 0 ? liveAnnouncements : DEFAULT_ANNOUNCEMENTS;
  const [scrolled, setScrolled] = useState(false);
  const [tickerIdx, setTickerIdx] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [megaOpen, setMegaOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 32);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setTickerIdx((i) => i + 1), 4500);
    return () => window.clearInterval(id);
  }, []);

  const searchResults = query.trim()
    ? products.filter(
        (p) =>
          p.name.toLowerCase().includes(query.toLowerCase()) ||
          p.brandName.toLowerCase().includes(query.toLowerCase()) ||
          p.categoryName.toLowerCase().includes(query.toLowerCase())
      ).slice(0, 5)
    : [];

  return (
    <header className="sticky top-0 z-40 w-full">
      {/* 1. Rotating Announcement Ticker */}
      <div className="bg-ink px-4 py-1.5 text-center text-xs font-medium text-white">
        <span className="inline-flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-aqua" />
          {announcements[tickerIdx % announcements.length]}
        </span>
      </div>

      {/* 2. Glass Header (shrinks on scroll) */}
      <div
        className={`glass-surface border-b border-border transition-all duration-300 ${
          scrolled ? "py-2 shadow-soft" : "py-3.5"
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <Link href="/" onClick={() => setZone("default")} aria-label="RG Gadget Home">
              <OrbitLogo compact={scrolled} />
            </Link>

            <nav className="hidden items-center gap-5 md:flex" aria-label="Primary navigation">
              <div
                className="relative"
                onMouseEnter={() => setMegaOpen(true)}
                onMouseLeave={() => setMegaOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => setMegaOpen((v) => !v)}
                  className="inline-flex items-center gap-1 text-sm font-medium text-foreground hover:text-[var(--accent)]"
                >
                  Shop <ChevronDown className="h-3.5 w-3.5" />
                </button>
                {megaOpen && (
                  <div className="absolute left-0 top-full pt-2">
                    <div className="w-[520px] rounded-card border border-border bg-surface-2 p-5 shadow-orbit">
                      <div className="grid grid-cols-2 gap-3">
                        {CATEGORIES.map((c) => (
                          <Link
                            key={c.slug}
                            href={`/shop?category=${c.slug}`}
                            onClick={() => {
                              setZone(c.zone);
                              setMegaOpen(false);
                            }}
                            className="rounded-input border border-border p-3 transition hover:border-[var(--accent)]"
                          >
                            <div className="font-heading text-sm font-semibold">{c.name}</div>
                            <div className="mt-0.5 text-xs text-foreground-muted">{c.desc}</div>
                            <div className="mt-1.5 font-mono text-xs text-[var(--accent)]">
                              From {formatPhp(c.fromPhp)}
                            </div>
                          </Link>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <Link href="/shop?deals=true" className="text-sm font-medium text-foreground hover:text-[var(--accent)]">
                Sulit Deals
              </Link>
              <Link href="/trade-in" className="text-sm font-medium text-foreground hover:text-[var(--accent)]">
                Trade-In
              </Link>
              <Link href="/orders/track" className="text-sm font-medium text-foreground hover:text-[var(--accent)]">
                Track Order
              </Link>
              <Link href="/admin" className="inline-flex items-center gap-1 text-xs font-semibold text-foreground-muted hover:text-[var(--accent)]">
                <ShieldCheck className="h-3.5 w-3.5" /> Admin
              </Link>
            </nav>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-pill border border-border bg-surface-2 text-foreground hover:border-[var(--accent)]"
              aria-label="Search gadgets"
            >
              <Search className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={toggleMode}
              className="inline-flex h-9 w-9 items-center justify-center rounded-pill border border-border bg-surface-2 text-foreground hover:border-[var(--accent)]"
              aria-label="Toggle light or dark mode"
            >
              {mode === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>

            <Link
              href="/wishlist"
              className="relative hidden h-9 w-9 items-center justify-center rounded-pill border border-border bg-surface-2 text-foreground hover:border-[var(--accent)] sm:inline-flex"
              aria-label="Wishlist"
            >
              <Heart className="h-4 w-4" />
              {wishlist.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-violet px-1 text-[10px] font-bold text-white">
                  {wishlist.length}
                </span>
              )}
            </Link>

            <Link
              href="/compare"
              className="relative hidden h-9 w-9 items-center justify-center rounded-pill border border-border bg-surface-2 text-foreground hover:border-[var(--accent)] sm:inline-flex"
              aria-label="Compare gadgets"
            >
              <GitCompareArrows className="h-4 w-4" />
              {compareIds.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-aqua px-1 text-[10px] font-bold text-ink">
                  {compareIds.length}
                </span>
              )}
            </Link>

            <Button
              variant="primary"
              size="sm"
              onClick={() => setCartOpen(true)}
              aria-label="Open cart"
              className="px-3"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="tabular-price">{cartCount}</span>
            </Button>

            <Link
              href="/account"
              className="hidden h-9 w-9 items-center justify-center rounded-pill border border-border bg-surface-2 text-foreground hover:border-[var(--accent)] md:inline-flex"
              aria-label="Account"
            >
              <User className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Instant Search Bar */}
        {searchOpen && (
          <div className="mx-auto mt-3 max-w-3xl px-4 pb-2">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-foreground-muted" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search iPhone 16 Pro Max, DJI Mini 4 Pro, Garmin..."
                className="h-11 w-full rounded-input border border-border bg-surface-2 pl-10 pr-10 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
              />
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  setQuery("");
                }}
                className="absolute right-3 text-foreground-muted hover:text-foreground"
                aria-label="Close search"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {searchResults.length > 0 && (
              <div className="mt-2 rounded-card border border-border bg-surface-2 p-2 shadow-soft">
                {searchResults.map((p) => (
                  <Link
                    key={p.id}
                    href={`/product?slug=${encodeURIComponent(p.slug)}`}
                    onClick={() => setSearchOpen(false)}
                    className="flex items-center justify-between rounded-input px-3 py-2 text-sm hover:bg-surface"
                  >
                    <div>
                      <span className="font-medium">{p.name}</span>
                      <span className="ml-2 text-xs text-foreground-muted">{p.brandName}</span>
                    </div>
                    <span className="tabular-price font-semibold text-[var(--accent)]">
                      {formatPhp(p.variants[0].pricePhp)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}

