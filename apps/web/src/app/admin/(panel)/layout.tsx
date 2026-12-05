"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard, Package, Boxes, ShoppingCart, Megaphone, LayoutTemplate,
  Palette, Settings, ArrowLeft, Inbox, LogOut, Loader2, ShieldAlert,
} from "lucide-react";
import { OrbitLogo } from "@/components/orbit/orbit-logo";
import { Button } from "@/components/ui/button";
import { apiFetch, ApiError } from "@/lib/api";
import { canAccess, isAdmin, type AdminArea } from "@/lib/admin-api";
import { useMe } from "@/components/admin/admin-kit";
import { cn } from "@/lib/utils";

const NAV_ITEMS: { href: string; label: string; icon: typeof LayoutDashboard; area: AdminArea }[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, area: "dashboard" },
  { href: "/admin/products", label: "Products & Serials", icon: Package, area: "catalog" },
  { href: "/admin/inventory", label: "Inventory", icon: Boxes, area: "inventory" },
  { href: "/admin/orders", label: "Orders", icon: ShoppingCart, area: "orders" },
  { href: "/admin/requests", label: "Customer Requests", icon: Inbox, area: "requests" },
  { href: "/admin/marketing", label: "Marketing & Pop-ups", icon: Megaphone, area: "marketing" },
  { href: "/admin/storefront", label: "Storefront Builder", icon: LayoutTemplate, area: "marketing" },
  { href: "/admin/theme", label: "Theme Studio", icon: Palette, area: "marketing" },
  { href: "/admin/settings", label: "Settings & Staff", icon: Settings, area: "settings" },
];

function areaFor(pathname: string): AdminArea {
  const match = NAV_ITEMS.filter((i) => i.href !== "/admin").find((i) => pathname.startsWith(i.href));
  return match?.area ?? "dashboard";
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();

  const me = useMe();
  const signedOut = me.error instanceof ApiError && me.error.status === 401;

  useEffect(() => {
    if (signedOut) router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
  }, [signedOut, pathname, router]);

  const logout = async () => {
    try {
      await apiFetch("/auth/logout", { method: "POST", noRefresh: true });
    } finally {
      queryClient.clear();
      router.replace("/admin/login");
    }
  };

  if (me.isPending || signedOut) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2 text-sm text-foreground-muted" role="status">
        <Loader2 className="h-4 w-4 animate-spin" /> Checking your session…
      </div>
    );
  }

  if (me.error || !isAdmin(me.data)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
        <ShieldAlert className="h-10 w-10 text-danger" />
        <p className="max-w-sm text-sm">
          {me.error ? "We couldn't verify your session. Check your connection and try again." : "Your account does not have back-office access."}
        </p>
        <div className="flex gap-2">
          {me.error && <Button variant="secondary" onClick={() => me.refetch()}>Retry</Button>}
          <Button onClick={logout}>Sign in as someone else</Button>
        </div>
      </div>
    );
  }

  const user = me.data;
  const allowed = canAccess(user, areaFor(pathname));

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
          {NAV_ITEMS.filter((item) => canAccess(user, item.area)).map((item) => {
            const Icon = item.icon;
            const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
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
        <div className="mt-6 hidden border-t border-border pt-4 text-xs lg:block">
          <div className="font-semibold">{user.fullName}</div>
          <div className="truncate text-foreground-muted">{user.email}</div>
          <div className="mt-1 text-foreground-muted">{user.roles.join(", ")}</div>
        </div>
        <Button variant="ghost" size="sm" className="mt-3 w-full justify-start" onClick={logout}>
          <LogOut className="h-4 w-4" /> Sign out
        </Button>
      </aside>
      <main className="flex-1 p-5 sm:p-8">
        {allowed ? (
          children
        ) : (
          <div className="flex flex-col items-center gap-3 py-20 text-center text-sm">
            <ShieldAlert className="h-8 w-8 text-danger" />
            Your role ({user.roles.join(", ")}) can&apos;t open this area.
            <Link href="/admin" className="font-semibold text-[var(--accent)]">Go to the dashboard</Link>
          </div>
        )}
      </main>
    </div>
  );
}
