"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Home, Grid, Flame, ShoppingBag, User, MessageCircle, X } from "lucide-react";
import { useStore } from "@/components/providers/store-provider";

export function MobileBottomBar() {
  const { cartCount, setCartOpen } = useStore();
  const [chatOpen, setChatOpen] = useState(false);

  return (
    <>
      {/* Messenger / Viber / WhatsApp Chat FAB */}
      <div className="fixed bottom-20 right-4 z-40 md:bottom-6 md:right-6">
        {chatOpen && (
          <div className="mb-3 w-56 rounded-card border border-border bg-surface-2 p-3 shadow-orbit">
            <div className="mb-2 flex items-center justify-between text-xs font-semibold">
              <span>Chat with RG Gadget</span>
              <button type="button" onClick={() => setChatOpen(false)} aria-label="Close chat menu">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-1.5 text-xs">
              <a
                href="#messenger-placeholder"
                className="block rounded-input border border-border px-3 py-2 hover:border-[var(--accent)]"
              >
                Messenger (Set link in Admin)
              </a>
              <a
                href="#viber-placeholder"
                className="block rounded-input border border-border px-3 py-2 hover:border-[var(--accent)]"
              >
                Viber (Set link in Admin)
              </a>
              <a
                href="#whatsapp-placeholder"
                className="block rounded-input border border-border px-3 py-2 hover:border-[var(--accent)]"
              >
                WhatsApp (Set link in Admin)
              </a>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => setChatOpen((v) => !v)}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-foreground)] shadow-orbit transition hover:scale-105"
          aria-label="Open customer chat options"
        >
          <MessageCircle className="h-5 w-5" />
        </button>
      </div>

      {/* Mobile Floating Bottom Bar (Home, Shop, Deals, Cart, Account) */}
      <nav
        className="glass-surface fixed bottom-3 left-3 right-3 z-40 flex items-center justify-around rounded-pill border border-border px-2 py-2 shadow-orbit md:hidden"
        aria-label="Mobile quick navigation"
      >
        <Link href="/" className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-foreground">
          <Home className="h-4 w-4" />
          <span>Home</span>
        </Link>
        <Link href="/shop" className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-foreground">
          <Grid className="h-4 w-4" />
          <span>Shop</span>
        </Link>
        <Link href="/shop?deals=true" className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-foreground">
          <Flame className="h-4 w-4 text-amber" />
          <span>Deals</span>
        </Link>
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="relative flex flex-col items-center gap-0.5 text-[11px] font-medium text-foreground"
        >
          <ShoppingBag className="h-4 w-4" />
          <span>Cart</span>
          {cartCount > 0 && (
            <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-violet px-1 text-[10px] font-bold text-white">
              {cartCount}
            </span>
          )}
        </button>
        <Link href="/account" className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-foreground">
          <User className="h-4 w-4" />
          <span>Account</span>
        </Link>
      </nav>
    </>
  );
}

