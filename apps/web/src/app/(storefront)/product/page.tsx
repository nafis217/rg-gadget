"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { notFound, useSearchParams } from "next/navigation";
import { ExternalLink, Check, Bell, Truck, Package, ShieldAlert, Loader2 } from "lucide-react";
import { useStore } from "@/components/providers/store-provider";
import { apiFetch, messageOf } from "@/lib/api";
import type { Product } from "@/lib/catalog-data";
import { useTheme } from "@/components/providers/theme-provider";
import { formatPhp, formatInstallment } from "@/lib/currency";
import { PSGC_REGIONS, getProvinceEta } from "@/lib/psgc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ProductVisual } from "@/components/orbit/product-visual";

export default function ProductDetailPage() {
  return (
    <Suspense fallback={null}>
      <ProductBySlug />
    </Suspense>
  );
}

function ProductBySlug() {
  const slug = useSearchParams().get("slug") ?? "";
  const { products, catalogStatus, reloadCatalog } = useStore();
  const product = products.find((p) => p.slug === slug);

  if (!product) {
    // Only a loaded catalog can prove the product doesn't exist.
    if (catalogStatus === "ready") notFound();
    return (
      <div className="mx-auto max-w-7xl px-4 py-24 text-center text-sm text-foreground-muted" role="status">
        {catalogStatus === "error" ? (
          <>
            We couldn&apos;t load this product. <Button size="sm" variant="secondary" onClick={reloadCatalog}>Try again</Button>
          </>
        ) : (
          <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Loading product…</span>
        )}
      </div>
    );
  }
  return <ProductDetail key={product.id} product={product} />;
}

function ProductDetail({ product }: { product: Product }) {
  const { addToCart } = useStore();
  const { setZone } = useTheme();

  const [selectedVariantId, setSelectedVariantId] = useState(product.variants[0]?.id);
  const [months, setMonths] = useState(12);
  const [selectedProvince, setSelectedProvince] = useState("Metro Manila");
  const [notifyEmail, setNotifyEmail] = useState("");
  const notify = useMutation({
    mutationFn: (variantId: string) => apiFetch("/catalog/back-in-stock", { body: { variantId, email: notifyEmail.trim() } }),
  });

  const variant = product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  const canBuy = product.isPreOrder || variant.stock > 0;

  useEffect(() => {
    setZone(product.zoneTheme);
    return () => setZone("default");
  }, [product.zoneTheme, setZone]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    sku: variant.sku,
    brand: { "@type": "Brand", name: product.brandName },
    offers: {
      "@type": "Offer",
      priceCurrency: "PHP",
      price: variant.pricePhp,
      availability: variant.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/PreOrder",
    },
  };

  return (
    <div className="relative overflow-hidden pb-24">
      <script
        type="application/ld+json"
        // Escape "<" so product text containing "</script>" cannot break out of the JSON-LD block (XSS).
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />

      {/* Variant Backdrop Glow */}
      <div
        className="pointer-events-none absolute left-1/2 top-24 h-[460px] w-[460px] -translate-x-1/2 rounded-full opacity-20 blur-3xl transition-colors duration-500"
        style={{ background: variant.backdropHex }}
      />

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6 text-xs text-foreground-muted">
          <Link href="/shop" className="hover:underline">Shop</Link> /{" "}
          <Link href={`/shop?category=${product.categorySlug}`} className="hover:underline">{product.categoryName}</Link> /{" "}
          <span className="text-foreground">{product.name}</span>
        </div>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Gallery */}
          <div className="lg:col-span-6">
            <ProductVisual
              label={`${product.name} · ${variant.colorName}`}
              imageUrl={product.imageUrl}
              categorySlug={product.categorySlug}
              glowHex={variant.backdropHex}
            />
          </div>

          {/* Purchase Panel */}
          <div className="lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="violet">{product.brandName}</Badge>
              <Badge variant="default">{product.condition}</Badge>
              {product.isPreOrder && <Badge variant="amber">Pre-Order · {product.preOrderEta}</Badge>}
            </div>

            <h1 className="mt-3 font-heading text-3xl font-bold sm:text-4xl">{product.name}</h1>
            <p className="mt-2 text-base text-foreground-muted">{product.description}</p>

            <div className="mt-6 flex items-baseline gap-3">
              <span className="tabular-price text-3xl font-bold">{formatPhp(variant.pricePhp)}</span>
              {variant.compareAtPhp && (
                <span className="tabular-price text-base text-foreground-muted line-through">
                  {formatPhp(variant.compareAtPhp)}
                </span>
              )}
            </div>

            {/* Installment Calculator */}
            <div className="mt-3 flex flex-wrap items-center gap-3 rounded-input border border-border bg-surface-2 px-4 py-2.5 text-xs">
              <span className="font-semibold">Installment:</span>
              <span className="tabular-price font-bold text-[var(--accent)]">
                {formatInstallment(variant.pricePhp, months)}
              </span>
              <select
                value={months}
                onChange={(e) => setMonths(Number(e.target.value))}
                aria-label="Installment term"
                className="ml-auto rounded-input border border-border bg-surface px-2 py-1"
              >
                <option value={6}>6 mos</option>
                <option value={12}>12 mos</option>
                <option value={24}>24 mos</option>
              </select>
            </div>

            {/* Variants */}
            <div className="mt-6">
              <label className="block text-xs font-semibold uppercase tracking-wider text-foreground-muted">
                Select Variant
              </label>
              <div className="mt-2 flex flex-wrap gap-2.5">
                {product.variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVariantId(v.id)}
                    className={`flex items-center gap-2 rounded-pill border px-4 py-2 text-xs font-semibold transition ${
                      v.id === variant.id
                        ? "orbit-border bg-surface-2 shadow-orbit"
                        : "border-border bg-surface-2/60 hover:border-[var(--accent)]"
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-border"
                      style={{ backgroundColor: v.colorHex }}
                    />
                    {v.title}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-foreground-muted">
                SKU: <span className="font-mono">{variant.sku}</span> ·{" "}
                {variant.stock > 0 ? (
                  <span className="font-semibold text-success">{variant.stock} units in stock</span>
                ) : (
                  <span className="font-semibold text-amber">Out of stock / Pre-Order</span>
                )}
              </p>
            </div>

            {/* Primary CTA or Notify Me */}
            <div className="mt-6 flex flex-wrap gap-3">
              <Button
                variant="primary"
                size="lg"
                className="flex-1"
                disabled={!canBuy}
                onClick={() => addToCart(product, variant)}
              >
                {product.isPreOrder ? "Pre-Order Now" : canBuy ? "Add to Orbit Cart" : "Out of Stock"}
              </Button>
            </div>

            {variant.stock === 0 && (
              notify.isSuccess && notify.variables === variant.id ? (
                <p role="status" className="mt-4 text-xs font-medium text-success">
                  We will email {notifyEmail} when {variant.title} is back in stock.
                </p>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    notify.mutate(variant.id);
                  }}
                  className="mt-4 rounded-card border border-border bg-surface-2 p-3"
                >
                  <div className="flex gap-2">
                    <Input
                      type="email"
                      required
                      aria-label="Email for restock alert"
                      value={notifyEmail}
                      onChange={(e) => setNotifyEmail(e.target.value)}
                      placeholder="Email for restock alert"
                    />
                    <Button type="submit" variant="secondary" size="sm" disabled={notify.isPending}>
                      <Bell className="h-4 w-4" /> Notify Me
                    </Button>
                  </div>
                  {notify.error && <p role="alert" className="mt-2 text-xs text-danger">{messageOf(notify.error)}</p>}
                </form>
              )
            )}

            {/* Delivery Estimate by Province */}
            <div className="mt-6 rounded-card border border-border bg-surface-2 p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-xs font-semibold">
                  <Truck className="h-4 w-4 text-[var(--accent)]" /> Delivery Estimate
                </span>
                <select
                  value={selectedProvince}
                  onChange={(e) => setSelectedProvince(e.target.value)}
                  aria-label="Select province for delivery estimate"
                  className="rounded-input border border-border bg-surface px-2.5 py-1 text-xs"
                >
                  {PSGC_REGIONS.flatMap((r) => r.provinces).map((prov) => (
                    <option key={prov.code} value={prov.name}>{prov.name}</option>
                  ))}
                </select>
              </div>
              <p className="mt-2 text-xs text-foreground-muted">
                Estimated arrival to <strong>{selectedProvince}</strong>: {getProvinceEta(selectedProvince)}.
              </p>
            </div>

            {/* CAAP RPAS Reminder for DJI Drones */}
            {product.isDjiDrone && (
              <div className="mt-4 flex items-start gap-3 rounded-card border border-aqua/40 bg-ink p-4 text-xs text-white">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-aqua" />
                <div>
                  <strong className="text-aqua">CAAP RPAS Reminder:</strong> Before flying your drone in the Philippines, review official Civil Aviation Authority of the Philippines regulations at{" "}
                  <a
                    href="https://www.caap.gov.ph/rpas-regulations/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-aqua underline"
                  >
                    caap.gov.ph/rpas-regulations <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* What's in the box & Specs */}
        <div className="mt-14 grid grid-cols-1 gap-8 md:grid-cols-2">
          <div className="rounded-card border border-border bg-surface-2 p-6">
            <h2 className="flex items-center gap-2 font-heading text-xl font-bold">
              <Package className="h-5 w-5 text-[var(--accent)]" /> What&apos;s in the Box
            </h2>
            <ul className="mt-4 space-y-2 text-sm text-foreground-muted">
              {product.whatsInTheBox.map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-success" /> {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-card border border-border bg-surface-2 p-6">
            <h2 className="font-heading text-xl font-bold">Technical Specifications</h2>
            <dl className="mt-4 divide-y divide-border text-sm">
              {product.specs.map((s) => (
                <div key={s.key} className="flex justify-between py-2.5">
                  <dt className="text-foreground-muted">{s.group} · {s.key}</dt>
                  <dd className="font-mono text-xs font-semibold">{s.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}

