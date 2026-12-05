"use client";

import React from "react";
import Link from "next/link";
import { X, Trash2, Plus, Minus, ShoppingBag, ArrowRight } from "lucide-react";
import { useStore } from "@/components/providers/store-provider";
import { formatPhp } from "@/lib/currency";
import { Button } from "@/components/ui/button";

export function CartDrawer() {
  const { cart, cartOpen, setCartOpen, updateQty, removeFromCart, cartSubtotalPhp, settings, products, addToCart } =
    useStore();

  if (!cartOpen) return null;

  const freeThreshold = settings.freeShippingThresholdPhp;
  const remainingForFree = Math.max(0, freeThreshold - cartSubtotalPhp);
  const bundleSuggestion = products.find((p) => p.slug === "airpods-pro-2");

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping Cart">
      <div className="fixed inset-0 bg-ink/60" onClick={() => setCartOpen(false)} />
      <aside className="glass-surface relative z-10 flex h-full w-full max-w-md flex-col border-l border-border shadow-orbit">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2 font-heading text-lg font-bold">
            <ShoppingBag className="h-5 w-5 text-[var(--accent)]" />
            Your Orbit Cart
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            className="rounded-pill p-1.5 hover:bg-surface-2"
            aria-label="Close cart"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Free Shipping Bar */}
        <div className="border-b border-border bg-surface-2/60 px-5 py-3 text-xs">
          {remainingForFree === 0 ? (
            <span className="font-semibold text-success">
              You unlocked FREE nationwide shipping!
            </span>
          ) : (
            <span className="text-foreground-muted">
              Add <strong className="tabular-price text-foreground">{formatPhp(remainingForFree)}</strong> more for free nationwide shipping.
            </span>
          )}
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-pill bg-border">
            <div
              className="h-full rounded-pill transition-all duration-300"
              style={{
                width: `${Math.min(100, (cartSubtotalPhp / freeThreshold) * 100)}%`,
                background: "var(--orbit-gradient)",
              }}
            />
          </div>
        </div>

        {/* Cart Items */}
        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <p className="font-heading text-base font-semibold">Your cart is empty</p>
              <p className="mt-1 text-sm text-foreground-muted">
                Explore flagship Apple, DJI, and fitness tech to get started.
              </p>
              <Link href="/shop" onClick={() => setCartOpen(false)} className="mt-4">
                <Button variant="primary">Browse Gadgets</Button>
              </Link>
            </div>
          ) : (
            <>
              {cart.map((item) => (
                <div
                  key={item.variantId}
                  className="flex items-center justify-between gap-3 rounded-card border border-border bg-surface-2 p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/product?slug=${encodeURIComponent(item.slug)}`}
                      onClick={() => setCartOpen(false)}
                      className="block truncate font-heading text-sm font-semibold hover:text-[var(--accent)]"
                    >
                      {item.name}
                    </Link>
                    <p className="truncate text-xs text-foreground-muted">{item.variantTitle}</p>
                    <p className="tabular-price mt-1 text-sm font-semibold">
                      {formatPhp(item.pricePhp * item.quantity)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateQty(item.variantId, item.quantity - 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-pill border border-border hover:border-[var(--accent)]"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="tabular-price w-6 text-center text-xs font-semibold">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQty(item.variantId, item.quantity + 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-pill border border-border hover:border-[var(--accent)]"
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.variantId)}
                      className="ml-1 text-foreground-muted hover:text-danger"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}

              {/* Added-to-cart bundle suggestion */}
              {bundleSuggestion && !cart.some((i) => i.productId === bundleSuggestion.id) && (
                <div className="rounded-card border border-border bg-surface p-3.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                    Complete Your Orbit
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-heading text-sm font-semibold">{bundleSuggestion.name}</p>
                      <p className="tabular-price text-xs text-foreground-muted">
                        {formatPhp(bundleSuggestion.variants[0].pricePhp)}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => addToCart(bundleSuggestion, bundleSuggestion.variants[0])}
                    >
                      + Add
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        {cart.length > 0 && (
          <div className="border-t border-border bg-surface-2 p-5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-foreground-muted">Subtotal</span>
              <span className="tabular-price text-lg font-bold">{formatPhp(cartSubtotalPhp)}</span>
            </div>
            <p className="mt-1 text-xs text-foreground-muted">
              Shipping & promos calculated at checkout.
            </p>
            <Link href="/checkout" onClick={() => setCartOpen(false)} className="mt-4 block">
              <Button variant="primary" className="w-full">
                Proceed to Checkout <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        )}
      </aside>
    </div>
  );
}

