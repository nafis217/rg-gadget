"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { X, Sparkles, ShieldCheck } from "lucide-react";
import { useStore } from "@/components/providers/store-provider";
import { Button } from "@/components/ui/button";
import { formatPhp } from "@/lib/currency";
import { ProductVisual } from "@/components/orbit/product-visual";

const COOLDOWN_KEY = "rg-popup-cooldown-until";

export function PopupsManager() {
  const pathname = usePathname();
  const { consentStatus, setConsentStatus, quickViewProduct, setQuickViewProduct, addToCart } = useStore();
  const [welcomeOpen, setWelcomeOpen] = useState(false);

  const isCheckout = pathname.startsWith("/checkout");
  const isAdmin = pathname.startsWith("/admin");

  useEffect(() => {
    if (isCheckout || isAdmin) return;
    const cooldownUntil = Number(window.localStorage.getItem(COOLDOWN_KEY) || "0");
    if (Date.now() < cooldownUntil) return;
    if (window.sessionStorage.getItem("rg-marketing-popup-shown")) return;

    const trigger = () => {
      if (window.sessionStorage.getItem("rg-marketing-popup-shown")) return;
      window.sessionStorage.setItem("rg-marketing-popup-shown", "1");
      setWelcomeOpen(true);
    };

    const timer = window.setTimeout(trigger, 8000);
    const onScroll = () => {
      const pct = window.scrollY / Math.max(1, document.body.scrollHeight - window.innerHeight);
      if (pct >= 0.4) trigger();
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [isCheckout, isAdmin]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (welcomeOpen) closeWelcome();
        if (quickViewProduct) setQuickViewProduct(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [welcomeOpen, quickViewProduct, setQuickViewProduct]);

  const closeWelcome = () => {
    setWelcomeOpen(false);
    // 7-day cooldown
    window.localStorage.setItem(COOLDOWN_KEY, String(Date.now() + 7 * 24 * 60 * 60 * 1000));
  };

  return (
    <>
      {/* Cookie / Data Privacy Act 2012 Consent */}
      {consentStatus === "pending" && (
        <div
          role="dialog"
          aria-label="Privacy and cookie consent"
          className="glass-surface fixed bottom-20 left-4 right-4 z-50 mx-auto max-w-2xl rounded-card border border-border p-4 shadow-orbit md:bottom-6"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5 text-xs">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
              <p className="text-foreground-muted">
                We use essential cookies for your cart and optional analytics (GA4 / Meta Pixel) only with your consent under the{" "}
                <strong className="text-foreground">Data Privacy Act of 2012</strong>.
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button size="sm" variant="secondary" onClick={() => setConsentStatus("declined")}>
                Essential Only
              </Button>
              <Button size="sm" variant="primary" onClick={() => setConsentStatus("accepted")}>
                Accept All
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Welcome Offer Popup (Bottom sheet on mobile, modal on desktop) */}
      {welcomeOpen && !isCheckout && !isAdmin && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Welcome Offer">
          <div className="glass-surface relative w-full max-w-md rounded-t-card border border-border p-6 shadow-orbit sm:rounded-card">
            <button
              type="button"
              onClick={closeWelcome}
              className="absolute right-4 top-4 rounded-pill p-1.5 hover:bg-surface-2"
              aria-label="Close offer"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="inline-flex items-center gap-1.5 rounded-pill bg-amber px-3 py-1 text-xs font-bold text-ink">
              <Sparkles className="h-3.5 w-3.5" /> Sulit Welcome Offer
            </div>
            <h3 className="mt-3 font-heading text-2xl font-bold">Take ₱500 off your first orbit</h3>
            <p className="mt-2 text-sm text-foreground-muted">
              Use code <span className="font-mono font-bold text-foreground">SULIT500</span> at checkout on orders ₱10,000 and above.
            </p>
            <div className="mt-5 flex gap-2">
              <Button variant="primary" className="w-full" onClick={closeWelcome}>
                Got it, Shop Now
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Quick View Modal */}
      {quickViewProduct && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Quick view">
          <div className="glass-surface relative w-full max-w-lg rounded-t-card border border-border p-6 shadow-orbit sm:rounded-card">
            <button
              type="button"
              onClick={() => setQuickViewProduct(null)}
              className="absolute right-4 top-4 rounded-pill p-1.5 hover:bg-surface-2"
              aria-label="Close quick view"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <ProductVisual
                label={quickViewProduct.imageLabel}
                categorySlug={quickViewProduct.categorySlug}
                glowHex={quickViewProduct.variants[0].backdropHex}
              />
              <div className="flex flex-col justify-between">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                    {quickViewProduct.brandName}
                  </span>
                  <h3 className="mt-1 font-heading text-xl font-bold">{quickViewProduct.name}</h3>
                  <p className="mt-1 text-xs text-foreground-muted">{quickViewProduct.tagline}</p>
                  <p className="tabular-price mt-3 text-2xl font-bold">
                    {formatPhp(quickViewProduct.variants[0].pricePhp)}
                  </p>
                </div>
                <Button
                  variant="primary"
                  className="mt-4 w-full"
                  onClick={() => {
                    addToCart(quickViewProduct, quickViewProduct.variants[0]);
                    setQuickViewProduct(null);
                  }}
                >
                  Add to Cart
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

