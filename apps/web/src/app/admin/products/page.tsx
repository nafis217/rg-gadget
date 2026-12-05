"use client";

import React, { useState } from "react";
import { Plus, Download } from "lucide-react";
import { useStore } from "@/components/providers/store-provider";
import { formatPhp } from "@/lib/currency";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function AdminProductsPage() {
  const { products, setProducts } = useStore();
  const [name, setName] = useState("");
  const [price, setPrice] = useState("19990");
  const [backdropHex, setBackdropHex] = useState("#5B3DF5");
  const [serialSample, setSerialSample] = useState("IMEI-359128110042199");

  const handleAddProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    setProducts((prev) => [
      {
        id: `prod-${Date.now()}`,
        name: name.trim(),
        slug,
        tagline: "Added via Admin Back Office",
        description: "Configured in Admin.",
        categorySlug: "accessories",
        categoryName: "Action & Accessories",
        zoneTheme: "default",
        brandSlug: "apple",
        brandName: "Apple",
        condition: "BrandNew",
        whatsInTheBox: ["Main Unit", "USB-C Cable"],
        specs: [{ group: "General", key: "SKU", value: slug.toUpperCase() }],
        imageLabel: name.trim(),
        variants: [
          {
            id: `var-${Date.now()}`,
            sku: slug.toUpperCase(),
            title: "Standard",
            colorName: "Default",
            colorHex: backdropHex,
            backdropHex,
            pricePhp: Number(price) || 19990,
            stock: 10,
          },
        ],
      },
      ...prev,
    ]);
    setName("");
  };

  const handleExportCsv = () => {
    const rows = products.map((p) => `${p.name},${p.variants[0].sku},${p.variants[0].pricePhp},${p.variants[0].stock}`);
    const blob = new Blob([`Name,SKU,PricePhp,Stock\n${rows.join("\n")}`], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "rg-gadget-products.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-bold">Products, Variants & Serial/IMEI</h1>
        <Button size="sm" variant="secondary" onClick={handleExportCsv}>
          <Download className="h-3.5 w-3.5" /> Export CSV
        </Button>
      </div>

      <Card className="p-5">
        <h2 className="font-heading text-base font-bold">Quick Create Product</h2>
        <form onSubmit={handleAddProduct} className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-4">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Product Name" required />
          <Input type="number" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Price (PHP)" required />
          <div className="flex items-center gap-2 rounded-input border border-border bg-surface-2 px-3">
            <span className="text-xs text-foreground-muted">Variant Glow</span>
            <input type="color" value={backdropHex} onChange={(e) => setBackdropHex(e.target.value)} className="h-7 w-10 cursor-pointer bg-transparent" />
          </div>
          <Button type="submit"><Plus className="h-4 w-4" /> Add Product</Button>
        </form>
      </Card>

      <Card className="overflow-x-auto p-5">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs text-foreground-muted">
              <th className="pb-3">Product</th>
              <th className="pb-3">SKU</th>
              <th className="pb-3">Price</th>
              <th className="pb-3">Stock</th>
              <th className="pb-3">Glow</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {products.map((p) => (
              <tr key={p.id}>
                <td className="py-3 font-semibold">{p.name}</td>
                <td className="py-3 font-mono text-xs">{p.variants[0].sku}</td>
                <td className="tabular-price py-3">{formatPhp(p.variants[0].pricePhp)}</td>
                <td className="py-3"><Badge variant={p.variants[0].stock > 0 ? "success" : "amber"}>{p.variants[0].stock}</Badge></td>
                <td className="py-3">
                  <span className="inline-block h-4 w-4 rounded-full border border-border" style={{ backgroundColor: p.variants[0].backdropHex }} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card className="p-5">
        <h2 className="font-heading text-base font-bold">Serial / IMEI Registry</h2>
        <div className="mt-3 flex gap-2">
          <Input value={serialSample} onChange={(e) => setSerialSample(e.target.value)} />
          <Button variant="secondary" size="sm">Log Serial</Button>
        </div>
      </Card>
    </div>
  );
}

