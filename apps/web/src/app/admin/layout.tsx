"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Package, Boxes, ShoppingCart, Megaphone, LayoutTemplate,
  Palette, Settings, ArrowLeft
} from "lucide-react";
import { OrbitLogo } from "@/components/orbit/orbit-logo";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/products", label: "Products & Serials", icon: Package },
  { href: "/admin/inventory", label: "Inventory", icon: Boxes },
  { href: "/admin/orders", label: "Orders", icon: ShoppingCart },
  { href: "/admin/marketing", label: "Marketing & Pop-ups", icon: Megaphone },
  { href: "/admin/storefront", label: "Storefront Builder", icon: LayoutTemplate },
  { href: "/admin/theme", label: "Theme Studio", icon: Palette },
  { href: "/admin/settings", label: "Settings & Roles", icon: Settings },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-screen flex-col bg-surface lg:flex-row">
      <aside className="w-full border-b border-border bg-surface-2 p-4 lg:w-64 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between lg:block">
          <OrbitLogo compact />
          <Link href="/" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] lg:mt-3">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Storefront
          </Link>
        </div>
        <nav className="mt-5 flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible" aria-label="Admin navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex shrink-0 items-center gap-2.5 rounded-input px-3 py-2 text-xs font-semibold transition sm:text-sm",
                  active
                    ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                    : "text-foreground-muted hover:bg-surface hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>
      <main className="flex-1 p-5 sm:p-8">{children}</main>
    </div>
  );
}

