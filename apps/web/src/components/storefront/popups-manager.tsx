"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { X, Sparkles, ShieldCheck, ShoppingBag, Loader2 } from "lucide-react";
import { useStore } from "@/components/providers/store-provider";
import { Button } from "@/components/ui/button";
import { formatPhp } from "@/lib/currency";
import { apiFetch, messageOf } from "@/lib/api";
import { ProductVisual } from "@/components/orbit/product-visual";

const COOLDOWN_KEY = "rg-popup-cooldown-until";
const SHOWN_KEY = "rg-marketing-popup-shown";
const SPIN_SESSION_KEY = "rg-spin-session";

interface Prize { label: string; oddsDisplay: string; terms: string | null }
interface DrawResult extends Prize { couponCode: string | null }
interface RecentOrder { product: string; city: string; hoursAgo: number }

/** A per-tab key so the server gives one spin per visit (re-spins return the same prize). */
function spinSessionKey(): string {
  let key = window.sessionStorage.getItem(SPIN_SESSION_KEY);
  if (!key) {
    key = crypto.randomUUID();
    window.sessionStorage.setItem(SPIN_SESSION_KEY, key);
  }
  return key;
}

export function PopupsManager() {
  const pathname = usePathname();
  const { consentStatus, setConsentStatus, quickViewProduct, setQuickViewProduct, addToCart, settings } = useStore();
  const [spinOpen, setSpinOpen] = useState(false);

  const isCheckout = pathname.startsWith("/checkout");
  const isAdmin = pathname.startsWith("/admin");
  const marketingAllowed = !isCheckout && !isAdmin;

  // Spin wheel: only when enabled in the back office; opens after 8s or 40% scroll, once per session,
  // with a 7-day cooldown after it is dismissed.
  useEffect(() => {
    if (!marketingAllowed || !settings.spinWheelEnabled) return;
    const cooldownUntil = Number(window.localStorage.getItem(COOLDOWN_KEY) || "0");
    if (Date.now() < cooldownUntil || window.sessionStorage.getItem(SHOWN_KEY)) return;

    const trigger = () => {
      if (window.sessionStorage.getItem(SHOWN_KEY)) return;
      window.sessionStorage.setItem(SHOWN_KEY, "1");
      setSpinOpen(true);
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
  }, [marketingAllowed, settings.spinWheelEnabled]);

  const closeSpin = useCallback(() => {
    setSpinOpen(false);
    window.localStorage.setItem(COOLDOWN_KEY, String(Date.now() + 7 * 24 * 60 * 60 * 1000));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (spinOpen) closeSpin();
      if (quickViewProduct) setQuickViewProduct(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [spinOpen, closeSpin, quickViewProduct, setQuickViewProduct]);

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

      {spinOpen && marketingAllowed && settings.spinWheelEnabled && <SpinWheelDialog onClose={closeSpin} />}

      {marketingAllowed && settings.recentOrderToastEnabled && <RecentOrderToast />}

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
                imageUrl={quickViewProduct.imageUrl}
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


function SpinWheelDialog({ onClose }: { onClose: () => void }) {
  const prizes = useQuery({ queryKey: ["spin-prizes"], queryFn: () => apiFetch<Prize[]>("/catalog/spin-wheel/prizes") });
  const draw = useMutation({
    mutationFn: () => apiFetch<DrawResult>("/catalog/spin-wheel/draw", { method: "POST", headers: { "X-Session-Key": spinSessionKey() } }),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="spin-title">
      <div className="glass-surface relative w-full max-w-md rounded-t-card border border-border p-6 shadow-orbit sm:rounded-card">
        <button type="button" onClick={onClose} className="absolute right-4 top-4 rounded-pill p-1.5 hover:bg-surface-2" aria-label="Close">
          <X className="h-4 w-4" />
        </button>
        <div className="inline-flex items-center gap-1.5 rounded-pill bg-amber px-3 py-1 text-xs font-bold text-ink">
          <Sparkles className="h-3.5 w-3.5" /> Spin the Orbit
        </div>
        <h3 id="spin-title" className="mt-3 font-heading text-2xl font-bold">
          {draw.data ? draw.data.label : "One free spin per visit"}
        </h3>

        {draw.data ? (
          <div className="mt-3 text-sm">
            {draw.data.couponCode ? (
              <p>
                Use code <span className="rounded-input bg-surface-2 px-2 py-0.5 font-mono font-bold">{draw.data.couponCode}</span> at checkout.
              </p>
            ) : null}
            {draw.data.terms && <p className="mt-1 text-xs text-foreground-muted">{draw.data.terms}</p>}
            <Button variant="primary" className="mt-5 w-full" onClick={onClose}>Shop Now</Button>
          </div>
        ) : (
          <>
            {prizes.isPending ? (
              <p className="mt-3 text-xs text-foreground-muted">Loading prizes…</p>
            ) : prizes.data && prizes.data.length > 0 ? (
              <table className="mt-3 w-full text-left text-xs">
                <caption className="sr-only">Prizes and odds</caption>
                <thead><tr className="text-foreground-muted"><th className="py-1 font-medium">Prize</th><th className="py-1 font-medium">Odds</th></tr></thead>
                <tbody>
                  {prizes.data.map((p) => (
                    <tr key={p.label} className="border-t border-border">
                      <td className="py-1.5">{p.label}{p.terms && <span className="block text-[11px] text-foreground-muted">{p.terms}</span>}</td>
                      <td className="py-1.5 tabular-price">{p.oddsDisplay}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="mt-3 text-xs text-foreground-muted">No prizes are available right now.</p>
            )}
            {draw.error && <p role="alert" className="mt-3 text-xs text-danger">{messageOf(draw.error)}</p>}
            <Button
              variant="primary"
              className="mt-5 w-full"
              onClick={() => draw.mutate()}
              disabled={draw.isPending || !prizes.data || prizes.data.length === 0}
            >
              {draw.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Spin
            </Button>
            <p className="mt-2 text-center text-[11px] text-foreground-muted">The result is drawn by our server using the odds shown.</p>
          </>
        )}
      </div>
    </div>
  );
}

/** Cycles through a few real, anonymised recent orders (product + city only). */
function RecentOrderToast() {
  const recent = useQuery({
    queryKey: ["recent-orders"],
    queryFn: () => apiFetch<RecentOrder[]>("/storefront/recent-orders"),
    staleTime: 5 * 60 * 1000,
  });
  const [index, setIndex] = useState(-1);
  const count = Math.min(recent.data?.length ?? 0, 3);

  useEffect(() => {
    if (count === 0) return;
    // Show each order for 6s, starting 15s after load, then every 25s.
    const timers: number[] = [];
    for (let i = 0; i < count; i++) {
      timers.push(window.setTimeout(() => setIndex(i), 15000 + i * 25000));
      timers.push(window.setTimeout(() => setIndex(-1), 21000 + i * 25000));
    }
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [count]);

  const order = index >= 0 ? recent.data?.[index] : undefined;
  if (!order) return null;
  return (
    <div role="status" className="glass-surface fixed bottom-24 left-4 z-40 flex max-w-xs items-center gap-3 rounded-card border border-border p-3 text-xs shadow-orbit md:bottom-6">
      <ShoppingBag className="h-4 w-4 shrink-0 text-[var(--accent)]" />
      <span>
        Someone in <strong>{order.city}</strong> bought <strong>{order.product}</strong>{" "}
        <span className="text-foreground-muted">{order.hoursAgo <= 1 ? "within the hour" : `${order.hoursAgo} hours ago`}</span>
      </span>
    </div>
  );
}
