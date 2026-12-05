import React from "react";
import { StorefrontHeader } from "@/components/storefront/header";
import { CartDrawer } from "@/components/storefront/cart-drawer";
import { MobileBottomBar } from "@/components/storefront/mobile-bar";
import { PopupsManager } from "@/components/storefront/popups-manager";
import { StorefrontFooter } from "@/components/storefront/footer";

export default function StorefrontLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <StorefrontHeader />
      <main className="flex-1">{children}</main>
      <StorefrontFooter />
      <CartDrawer />
      <MobileBottomBar />
      <PopupsManager />
    </div>
  );
}

