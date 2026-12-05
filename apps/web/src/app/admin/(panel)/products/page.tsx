"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Download, Save, Search } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatDateTime, type AdminProduct, type AdminSerial, type AdminVariant, type CatalogLookups } from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Field } from "@/components/ui/field";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader, QueryState, useAdminMutation } from "@/components/admin/admin-kit";

const PRODUCTS_KEY = ["admin", "products"];

function downloadCsv(products: AdminProduct[]) {
  const esc = (v: string | number) => {
    let s = String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // spreadsheet formula-injection guard
    return `"${s.replace(/"/g, '""')}"`;
  };
  const rows = products.flatMap((p) =>
    p.variants.map((v) => [p.name, v.sku, v.title, v.pricePhp, v.stock, p.publishStatus].map(esc).join(","))
  );
  const blob = new Blob([`Name,SKU,Variant,PricePhp,Available,Status\n${rows.join("\n")}`], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "rg-gadget-products.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdminProductsPage() {
  const products = useQuery({ queryKey: PRODUCTS_KEY, queryFn: () => apiFetch<AdminProduct[]>("/admin/products") });
  const lookups = useQuery({ queryKey: ["admin", "lookups"], queryFn: () => apiFetch<CatalogLookups>("/admin/catalog/lookups") });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Products, Variants & Serial/IMEI"
        description="Changes go live on the storefront within a minute. Every change is recorded in the audit log."
        actions={
          <Button size="sm" variant="secondary" disabled={!products.data} onClick={() => products.data && downloadCsv(products.data)}>
            <Download className="h-3.5 w-3.5" /> Export CSV
          </Button>
        }
      />

      {lookups.data && <CreateProductForm lookups={lookups.data} />}

      <Card className="overflow-x-auto p-5">
        <QueryState query={products}>
          {(list) =>
            list.length === 0 ? (
              <p className="text-sm text-foreground-muted">No products yet. Create your first one above.</p>
            ) : (
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-foreground-muted">
                    <th className="pb-3">Product / Variant</th>
                    <th className="pb-3">SKU</th>
                    <th className="pb-3">Price (₱)</th>
                    <th className="pb-3">Was (₱)</th>
                    <th className="pb-3">Glow</th>
                    <th className="pb-3">Available</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {list.map((p) =>
                    p.variants.map((v, i) => (
                      <VariantRow key={v.id} product={p} variant={v} first={i === 0} statuses={lookups.data?.publishStatuses ?? []} />
                    ))
                  )}
                </tbody>
              </table>
            )
          }
        </QueryState>
      </Card>

      <SerialRegistry products={products.data ?? []} />
    </div>
  );
}

function CreateProductForm({ lookups }: { lookups: CatalogLookups }) {
  const blank = {
    name: "",
    categorySlug: lookups.categories[0]?.slug ?? "",
    brandSlug: lookups.brands[0]?.slug ?? "",
    tagline: "",
    condition: "BrandNew",
    publishStatus: "Draft",
    sku: "",
    title: "Standard",
    price: "",
    stock: "0",
    backdropHex: "#5B3DF5",
    imageUrl: "",
  };
  const [form, setForm] = useState(blank);
  const set = (patch: Partial<typeof blank>) => setForm((f) => ({ ...f, ...patch }));

  const create = useAdminMutation(
    () =>
      apiFetch<{ id: string; slug: string }>("/admin/products", {
        body: {
          name: form.name,
          categorySlug: form.categorySlug,
          brandSlug: form.brandSlug,
          tagline: form.tagline || null,
          description: null,
          condition: form.condition,
          publishStatus: form.publishStatus,
          imageUrl: form.imageUrl.trim() || null,
          variant: {
            sku: form.sku,
            title: form.title,
            colorName: null,
            colorHex: form.backdropHex,
            backdropHex: form.backdropHex,
            pricePhp: Number(form.price),
            compareAtPhp: null,
            initialStock: Number(form.stock),
          },
        },
      }),
    { invalidate: [PRODUCTS_KEY, ["admin", "inventory"], ["catalog"]], success: (r) => `Created /product?slug=${r.slug}.` }
  );

  return (
    <Card className="p-5">
      <h2 className="font-heading text-base font-bold">Create Product</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate(undefined, { onSuccess: () => setForm(blank) });
        }}
        className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <Field label="Product name" className="lg:col-span-2">
          <Input value={form.name} onChange={(e) => set({ name: e.target.value })} required maxLength={160} />
        </Field>
        <Field label="Category">
          <Select value={form.categorySlug} onChange={(e) => set({ categorySlug: e.target.value })}>
            {lookups.categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Brand">
          <Select value={form.brandSlug} onChange={(e) => set({ brandSlug: e.target.value })}>
            {lookups.brands.map((b) => <option key={b.slug} value={b.slug}>{b.name}</option>)}
          </Select>
        </Field>
        <Field label="Tagline" className="lg:col-span-2">
          <Input value={form.tagline} onChange={(e) => set({ tagline: e.target.value })} maxLength={200} />
        </Field>
        <Field label="Condition">
          <Select value={form.condition} onChange={(e) => set({ condition: e.target.value })}>
            {lookups.conditions.map((c) => <option key={c}>{c}</option>)}
          </Select>
        </Field>
        <Field label="Status">
          <Select value={form.publishStatus} onChange={(e) => set({ publishStatus: e.target.value })}>
            {lookups.publishStatuses.map((s) => <option key={s}>{s}</option>)}
          </Select>
        </Field>
        <Field label="SKU">
          <Input value={form.sku} onChange={(e) => set({ sku: e.target.value })} required maxLength={64} className="font-mono uppercase" />
        </Field>
        <Field label="Variant title">
          <Input value={form.title} onChange={(e) => set({ title: e.target.value })} required maxLength={120} />
        </Field>
        <Field label="Price (₱)">
          <Input type="number" min={1} step="0.01" value={form.price} onChange={(e) => set({ price: e.target.value })} required />
        </Field>
        <Field label="Opening stock">
          <Input type="number" min={0} value={form.stock} onChange={(e) => set({ stock: e.target.value })} required />
        </Field>
        <Field label="Variant glow">
          <div className="flex h-11 items-center gap-2 rounded-input border border-border bg-surface-2 px-3">
            <input type="color" value={form.backdropHex} onChange={(e) => set({ backdropHex: e.target.value.toUpperCase() })} className="h-7 w-10 cursor-pointer bg-transparent" aria-label="Variant glow colour" />
            <span className="font-mono text-xs">{form.backdropHex}</span>
          </div>
        </Field>
        <Field label="Image URL (https://, optional)" className="lg:col-span-4">
          <Input type="url" value={form.imageUrl} onChange={(e) => set({ imageUrl: e.target.value })} maxLength={500} placeholder="https://…/photo.jpg" />
        </Field>
        <div className="flex items-end gap-3 lg:col-span-3">
          <Button type="submit" disabled={create.isPending}>
            <Plus className="h-4 w-4" /> {create.isPending ? "Creating…" : "Create Product"}
          </Button>
          {create.notice}
        </div>
      </form>
    </Card>
  );
}

function VariantRow({ product, variant, first, statuses }: { product: AdminProduct; variant: AdminVariant; first: boolean; statuses: string[] }) {
  const [price, setPrice] = useState(String(variant.pricePhp));
  const [compareAt, setCompareAt] = useState(variant.compareAtPhp ? String(variant.compareAtPhp) : "");
  const [glow, setGlow] = useState(variant.backdropHex ?? "#5B3DF5");
  const dirty = Number(price) !== variant.pricePhp || (Number(compareAt) || null) !== (variant.compareAtPhp || null) || glow !== (variant.backdropHex ?? "#5B3DF5");
  const invalidate = [PRODUCTS_KEY, ["catalog"]];

  const save = useAdminMutation(
    () => apiFetch(`/admin/variants/${variant.id}`, {
      method: "PATCH",
      body: { pricePhp: Number(price), compareAtPhp: Number(compareAt) || 0, backdropHex: glow },
    }),
    { invalidate, success: "Saved." }
  );
  const toggleActive = useAdminMutation(
    () => apiFetch(`/admin/variants/${variant.id}`, { method: "PATCH", body: { isActive: !variant.isActive } }),
    { invalidate }
  );
  const setStatus = useAdminMutation(
    (publishStatus: string) => apiFetch(`/admin/products/${product.id}`, { method: "PATCH", body: { publishStatus } }),
    { invalidate }
  );
  const setImage = useAdminMutation(
    (imageUrl: string) => apiFetch(`/admin/products/${product.id}`, { method: "PATCH", body: { imageUrl } }),
    { invalidate, success: "Photo updated." }
  );
  const editImage = () => {
    const next = window.prompt(`Image URL for ${product.name} (https://…, leave empty to remove)`, product.imageUrl ?? "");
    if (next !== null) setImage.mutate(next.trim());
  };

  return (
    <tr className={variant.isActive ? "" : "opacity-60"}>
      <td className="py-3 pr-3">
        {first && (
          <div className="flex items-center gap-2">
            {product.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- external product photo thumbnail
              <img src={product.imageUrl} alt="" referrerPolicy="no-referrer" className="h-9 w-9 rounded object-contain" />
            )}
            <span className="font-semibold">{product.name}</span>
            <button type="button" onClick={editImage} className="text-xs text-[var(--accent)] hover:underline">
              {product.imageUrl ? "Change photo" : "Add photo"}
            </button>
          </div>
        )}
        <div className="text-xs text-foreground-muted">{variant.title}</div>
      </td>
      <td className="py-3 pr-3 font-mono text-xs">{variant.sku}</td>
      <td className="py-3 pr-3">
        <Input type="number" min={1} step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="h-9 w-28" aria-label={`Price for ${variant.sku}`} />
      </td>
      <td className="py-3 pr-3">
        <Input type="number" min={0} step="0.01" value={compareAt} onChange={(e) => setCompareAt(e.target.value)} placeholder="—" className="h-9 w-28" aria-label={`Compare-at price for ${variant.sku}`} />
      </td>
      <td className="py-3 pr-3">
        <input type="color" value={glow} onChange={(e) => setGlow(e.target.value.toUpperCase())} className="h-7 w-9 cursor-pointer bg-transparent" aria-label={`Glow for ${variant.sku}`} />
      </td>
      <td className="py-3 pr-3">
        <Badge variant={variant.stock > 0 ? "success" : "amber"}>{variant.stock}</Badge>
      </td>
      <td className="py-3 pr-3">
        {first && (
          <Select
            value={product.publishStatus}
            onChange={(e) => setStatus.mutate(e.target.value)}
            className="h-9 w-32 text-xs"
            aria-label={`Status for ${product.name}`}
          >
            {statuses.map((s) => <option key={s}>{s}</option>)}
          </Select>
        )}
      </td>
      <td className="py-3">
        <div className="flex items-center gap-1.5">
          <Button size="sm" variant="secondary" disabled={!dirty || save.isPending} onClick={() => save.mutate(undefined)} aria-label={`Save ${variant.sku}`}>
            <Save className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="ghost" onClick={() => toggleActive.mutate(undefined)} disabled={toggleActive.isPending}>
            {variant.isActive ? "Hide" : "Show"}
          </Button>
        </div>
        {save.notice ?? toggleActive.notice ?? setStatus.notice ?? setImage.notice}
      </td>
    </tr>
  );
}

function SerialRegistry({ products }: { products: AdminProduct[] }) {
  const variants = products.flatMap((p) => p.variants.map((v) => ({ id: v.id, label: `${p.name} — ${v.title} (${v.sku})` })));
  const [variantId, setVariantId] = useState("");
  const [serial, setSerial] = useState("");
  const [search, setSearch] = useState("");
  const serials = useQuery({
    queryKey: ["admin", "serials", search],
    queryFn: () => apiFetch<AdminSerial[]>(`/admin/serials${search ? `?q=${encodeURIComponent(search)}` : ""}`),
  });
  const add = useAdminMutation(
    () => apiFetch("/admin/serials", { body: { variantId: variantId || variants[0]?.id, serialOrImei: serial } }),
    { invalidate: [["admin", "serials"]], success: "Serial registered." }
  );

  return (
    <Card className="p-5">
      <h2 className="font-heading text-base font-bold">Serial / IMEI Registry</h2>
      <form
        className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[2fr_1.5fr_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate(undefined, { onSuccess: () => setSerial("") });
        }}
      >
        <Select value={variantId} onChange={(e) => setVariantId(e.target.value)} aria-label="Variant">
          {variants.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
        </Select>
        <Input value={serial} onChange={(e) => setSerial(e.target.value)} placeholder="Serial or IMEI" required maxLength={64} className="font-mono" />
        <Button type="submit" variant="secondary" disabled={add.isPending || variants.length === 0}>Log Serial</Button>
      </form>
      <div className="mt-2">{add.notice}</div>

      <div className="relative mt-4">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search serials" className="pl-9" aria-label="Search serials" />
      </div>
      <div className="mt-3">
        <QueryState query={serials}>
          {(list) =>
            list.length === 0 ? (
              <p className="text-xs text-foreground-muted">No serials registered{search ? " match that search" : " yet"}.</p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {list.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span className="font-mono text-xs font-semibold">{s.serialOrImei}</span>
                    <span className="text-xs text-foreground-muted">{s.product} · {s.sku}</span>
                    <Badge>{s.status}</Badge>
                    <span className="text-[11px] text-foreground-muted">{formatDateTime(s.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )
          }
        </QueryState>
      </div>
    </Card>
  );
}
