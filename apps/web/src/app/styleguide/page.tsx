"use client";

import React from "react";
import Link from "next/link";
import { Sun, Moon, Sparkles, ShieldCheck, Truck, CreditCard, Smartphone, ArrowLeft } from "lucide-react";
import { useTheme, type ZoneTheme } from "@/components/providers/theme-provider";
import { OrbitLogo } from "@/components/orbit/orbit-logo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatPhp, formatInstallment } from "@/lib/currency";

const TOKENS = [
  { name: "--ink", hex: "#0B1020", bgClass: "bg-ink text-white", note: "Dark bg, main text on light" },
  { name: "--ink-2", hex: "#151B30", bgClass: "bg-ink-2 text-white", note: "Dark cards" },
  { name: "--paper", hex: "#F7F8FC", bgClass: "bg-paper text-ink border border-border", note: "Light background" },
  { name: "--white", hex: "#FFFFFF", bgClass: "bg-white text-ink border border-border", note: "Pure white" },
  { name: "--violet", hex: "#5B3DF5", bgClass: "bg-violet text-white", note: "Primary buttons, links on light" },
  { name: "--violet-soft", hex: "#A08CFF", bgClass: "bg-violet-soft text-ink", note: "Links & accents on dark" },
  { name: "--aqua", hex: "#2EE6C5", bgClass: "bg-aqua text-ink", note: "Highlights on dark (never text on white)" },
  { name: "--amber", hex: "#FFB020", bgClass: "bg-amber text-ink", note: "Sale & countdown badges" },
  { name: "--lime", hex: "#C6F432", bgClass: "bg-lime text-ink", note: "Fitness zone only, on ink" },
  { name: "--muted", hex: "#4A5170", bgClass: "bg-muted text-white", note: "Secondary text on light" },
  { name: "--muted-dark", hex: "#A9B1D1", bgClass: "bg-muted-dark text-ink", note: "Secondary text on dark" },
  { name: "--success", hex: "#0F7A55", bgClass: "bg-success text-white", note: "Success state" },
  { name: "--danger", hex: "#C8243C", bgClass: "bg-danger text-white", note: "Error / danger state" },
];

const ZONES: { id: ZoneTheme; label: string; desc: string }[] = [
  { id: "default", label: "Default", desc: "Follows Light / Dark toggle" },
  { id: "apple", label: "Apple Zone", desc: "Paper bg, ink text, violet actions" },
  { id: "dji", label: "DJI Zone", desc: "Ink bg, aqua accents, HUD spec lines" },
  { id: "fitness", label: "Fitness Zone", desc: "Ink bg, lime accents, energetic" },
];

export default function StyleguidePage() {
  const { mode, toggleMode, zone, setZone } = useTheme();

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
        <div className="flex items-center gap-4">
          <OrbitLogo showTagline />
          <Badge variant="violet">Phase 2 · Design System</Badge>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" size="sm" onClick={toggleMode}>
            {mode === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            {mode === "light" ? "Dark Mode" : "Light Mode"}
          </Button>
          <Link href="/">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="h-4 w-4" /> Storefront
            </Button>
          </Link>
        </div>
      </div>

      {/* Zone Theme Switcher */}
      <section className="mb-12">
        <h1 className="font-heading text-3xl font-bold tracking-tight">ORBIT Design System</h1>
        <p className="mt-2 max-w-2xl text-foreground-muted">
          Every gadget sits at the center of an orbit. Switch zone themes below to verify the 500ms smooth token transition and WCAG AA contrast.
        </p>
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ZONES.map((z) => (
            <button
              key={z.id}
              onClick={() => setZone(z.id)}
              className={`rounded-card border p-4 text-left transition-all ${
                zone === z.id
                  ? "orbit-border bg-surface-2 shadow-orbit"
                  : "border-border bg-surface-2/60 hover:border-[var(--accent)]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-heading font-semibold">{z.label}</span>
                {zone === z.id && <Badge variant="aqua">Active</Badge>}
              </div>
              <p className="mt-1 text-xs text-foreground-muted">{z.desc}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Color Tokens */}
      <section className="mb-12">
        <h2 className="mb-4 font-heading text-2xl font-bold">Color Tokens</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {TOKENS.map((t) => (
            <div key={t.name} className="overflow-hidden rounded-card border border-border bg-surface-2 shadow-soft">
              <div className={`flex h-20 items-end p-3 font-mono text-xs font-semibold ${t.bgClass}`}>
                {t.hex}
              </div>
              <div className="p-3">
                <p className="font-mono text-xs font-semibold">{t.name}</p>
                <p className="mt-0.5 text-xs text-foreground-muted">{t.note}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 rounded-card border border-border bg-surface-2 p-4">
          <p className="font-mono text-xs font-semibold">--orbit-gradient</p>
          <div
            className="mt-2 h-8 w-full rounded-pill"
            style={{ background: "var(--orbit-gradient)" }}
          />
          <p className="mt-2 text-xs text-foreground-muted">
            Used strictly for rings, borders, and glows — never behind small text.
          </p>
        </div>
      </section>

      {/* Typography & Tabular PHP Prices */}
      <section className="mb-12">
        <h2 className="mb-4 font-heading text-2xl font-bold">Typography & PHP Pricing</h2>
        <Card>
          <CardContent className="space-y-4 pt-6">
            <div>
              <span className="text-xs text-foreground-muted">Space Grotesk 700 · Hero (72px clamp)</span>
              <p className="font-heading text-4xl font-bold leading-none tracking-tight sm:text-5xl">
                Your tech, in orbit.
              </p>
            </div>
            <div>
              <span className="text-xs text-foreground-muted">Inter 400/500 · Body</span>
              <p className="text-base text-foreground-muted">
                Sulit deals on flagship phones, laptops, drones, and fitness wearables — delivered nationwide across the Philippines.
              </p>
            </div>
            <div className="flex flex-wrap items-baseline gap-6">
              <div>
                <span className="block text-xs text-foreground-muted">JetBrains Mono · Tabular PHP</span>
                <span className="tabular-price text-3xl font-bold">{formatPhp(94990)}</span>
              </div>
              <div>
                <span className="block text-xs text-foreground-muted">Installment</span>
                <span className="tabular-price text-lg text-foreground-muted">{formatInstallment(94990, 12)}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Components */}
      <section className="mb-12">
        <h2 className="mb-4 font-heading text-2xl font-bold">Buttons, Badges, Inputs & Cards</h2>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Buttons & Badges</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-3">
                <Button variant="primary">
                  <Sparkles className="h-4 w-4" /> Primary Action
                </Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="amber">Sulit Deal</Button>
                <Button variant="success">Confirmed</Button>
                <Button variant="danger">Remove</Button>
                <Button variant="ghost">Ghost</Button>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="violet">New Arrival</Badge>
                <Badge variant="aqua">DJI Zone</Badge>
                <Badge variant="amber">Flash Sale -15%</Badge>
                <Badge variant="lime">Fitness Zone</Badge>
                <Badge variant="success">In Stock</Badge>
                <Badge variant="danger">Low Stock</Badge>
              </div>
            </CardContent>
          </Card>

          <Card orbit>
            <CardHeader>
              <CardTitle>Orbit Border Card & Inputs (Radius 12 / 20)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input placeholder="Search iPhone 16 Pro, DJI Mini 4 Pro, Garmin..." />
              <div className="flex items-center gap-4 text-xs text-foreground-muted">
                <span className="inline-flex items-center gap-1"><ShieldCheck className="h-4 w-4" /> Store Warranty</span>
                <span className="inline-flex items-center gap-1"><Truck className="h-4 w-4" /> Nationwide</span>
                <span className="inline-flex items-center gap-1"><CreditCard className="h-4 w-4" /> GCash / Maya</span>
                <span className="inline-flex items-center gap-1"><Smartphone className="h-4 w-4" /> +63 Support</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>
    </main>
  );
}

