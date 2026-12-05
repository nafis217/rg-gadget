"use client";

import React, { useState } from "react";
import { Download, AlertTriangle } from "lucide-react";
import { useStore } from "@/components/providers/store-provider";
import { formatPhp } from "@/lib/currency";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function AdminDashboardPage() {
  const { products } = useStore();
  const [dateRange, setDateRange] = useState("30d");

  const lowStock = products.flatMap((p) =>
    p.variants
      .filter((v) => v.stock <= 6)
      .map((v) => ({ name: p.name, sku: v.sku, stock: v.stock }))
  );

  const handleExportCsv = () => {
    const csv = "Metric,Value\nTotal Sales PHP,0.00\nOrders,0\nAverage Order PHP,0.00\n";
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rg-gadget-report-${dateRange}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold sm:text-3xl">Admin Dashboard</h1>
          <p className="text-xs text-foreground-muted">Timezone: Asia/Manila · Currency: PHP</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            aria-label="Date filter"
            className="h-9 rounded-input border border-border bg-surface-2 px-3 text-xs font-semibold"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
          </select>
          <Button size="sm" variant="secondary" onClick={handleExportCsv}>
            <Download className="h-3.5 w-3.5" /> Export CSV
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total Sales", value: formatPhp(0), note: "No fabricated sales" },
          { label: "Orders", value: "0", note: "Live from API when connected" },
          { label: "Average Order", value: formatPhp(0), note: "PHP" },
          { label: "Low Stock Alerts", value: String(lowStock.length), note: "≤ 6 units" },
        ].map((kpi) => (
          <Card key={kpi.label} className="p-5">
            <div className="text-xs font-semibold text-foreground-muted">{kpi.label}</div>
            <div className="tabular-price mt-2 font-heading text-2xl font-bold">{kpi.value}</div>
            <div className="mt-1 text-[11px] text-foreground-muted">{kpi.note}</div>
          </Card>
        ))}
      </div>

      <Card className="p-5">
        <div className="flex items-center gap-2 font-heading text-base font-bold">
          <AlertTriangle className="h-4 w-4 text-amber" /> Low Stock Variants
        </div>
        <div className="mt-4 space-y-2 text-sm">
          {lowStock.map((item) => (
            <div key={item.sku} className="flex items-center justify-between rounded-input border border-border px-4 py-2.5">
              <div>
                <span className="font-semibold">{item.name}</span>
                <span className="ml-2 font-mono text-xs text-foreground-muted">{item.sku}</span>
              </div>
              <Badge variant={item.stock === 0 ? "danger" : "amber"}>
                {item.stock} left
              </Badge>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

