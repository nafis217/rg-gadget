"use client";

import React from "react";
import Link from "next/link";
import { Home, Grid, Flame, ShoppingBag, User } from "lucide-react";
import { useStore } from "@/components/providers/store-provider";

export function MobileBottomBar() {
  const { cartCount, setCartOpen } = useStore();

  return (
    <>
      {/* Chat button removed until real Messenger/Viber/WhatsApp links are configured. */}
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
            <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-bold text-[var(--accent-foreground)]">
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

