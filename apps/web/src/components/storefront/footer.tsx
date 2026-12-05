"use client";

import React, { useState } from "react";
import Link from "next/link";
import { OrbitLogo } from "@/components/orbit/orbit-logo";
import { useStore } from "@/components/providers/store-provider";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function StorefrontFooter() {
  const { settings } = useStore();
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail("");
  };

  return (
    <footer className="mt-20 border-t border-border bg-surface-2 pb-24 pt-14 md:pb-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <OrbitLogo showTagline />
            <p className="mt-4 text-xs leading-relaxed text-foreground-muted">
              Store Address: {settings.storeAddress}
              <br />
              Phone: {settings.phone}
              <br />
              Email: {settings.email}
              <br />
              DTI Reg: {settings.dtiNumber}
            </p>
            <p className="mt-3 text-[11px] text-foreground-muted">
              RG Gadget is an independent gadget shop in the Philippines and is not an authorized Apple or DJI reseller.
            </p>
          </div>

          <div>
            <h3 className="font-heading text-sm font-semibold">Customer Care</h3>
            <ul className="mt-3 space-y-2 text-sm text-foreground-muted">
              <li><Link href="/orders/track" className="hover:text-foreground">Track Your Order</Link></li>
              <li><Link href="/trade-in" className="hover:text-foreground">Trade-In Estimate</Link></li>
              <li><Link href="/warranty" className="hover:text-foreground">Warranty Claim</Link></li>
              <li><Link href="/stores" className="hover:text-foreground">Store & Pickup Hub</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-heading text-sm font-semibold">Policies & Privacy</h3>
            <ul className="mt-3 space-y-2 text-sm text-foreground-muted">
              <li><Link href="/privacy" className="hover:text-foreground">Privacy Policy (DPA 2012)</Link></li>
              <li><Link href="/terms" className="hover:text-foreground">Terms & Warranty</Link></li>
              <li><Link href="/account" className="hover:text-foreground">Data Deletion Request</Link></li>
              <li><Link href="/styleguide" className="hover:text-foreground">ORBIT Styleguide</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-heading text-sm font-semibold">Sulit Deals Newsletter</h3>
            <p className="mt-2 text-xs text-foreground-muted">
              Get real restock alerts and payday sale drops. Protected under the Data Privacy Act of 2012.
            </p>
            <form onSubmit={handleSubscribe} className="mt-3 flex gap-2">
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@email.com"
                aria-label="Newsletter email"
              />
              <Button type="submit" size="sm">Join</Button>
            </form>
            {subscribed && (
              <p className="mt-2 text-xs font-medium text-success">
                Subscribed! Watch your inbox for our next Orbit drop.
              </p>
            )}
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 text-xs text-foreground-muted">
          <div className="flex flex-wrap gap-2">
            <span className="rounded-pill border border-border px-2.5 py-1">GCash</span>
            <span className="rounded-pill border border-border px-2.5 py-1">Maya</span>
            <span className="rounded-pill border border-border px-2.5 py-1">QR Ph</span>
            <span className="rounded-pill border border-border px-2.5 py-1">Cards & Installments</span>
            <span className="rounded-pill border border-border px-2.5 py-1">COD</span>
            <span className="rounded-pill border border-border px-2.5 py-1">J&T · LBC · Ninja Van · Lalamove</span>
          </div>
          <span>© {new Date().getFullYear()} RG Gadget Philippines · Asia/Manila</span>
        </div>
      </div>
    </footer>
  );
}

