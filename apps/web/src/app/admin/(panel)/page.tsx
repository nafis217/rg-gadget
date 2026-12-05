"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Download, AlertTriangle, Clock } from "lucide-react";
import { API_BASE_URL, apiFetch } from "@/lib/api";
import { canAccess, formatDateTime, type Dashboard } from "@/lib/admin-api";
import { formatPhp } from "@/lib/currency";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { PageHeader, QueryState, STATUS_BADGE, useMe } from "@/components/admin/admin-kit";

export default function AdminDashboardPage() {
  const [days, setDays] = useState(30);
  const me = useMe();
  const dashboard = useQuery({
    queryKey: ["admin", "dashboard", days],
    queryFn: () => apiFetch<Dashboard>(`/admin/dashboard?days=${days}`),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Dashboard"
        description="Timezone: Asia/Manila · Currency: PHP · Cancelled orders are excluded from sales."
        actions={
          <>
            <Select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Date range" className="h-9 w-auto text-xs font-semibold">
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
              <option value={365}>Last 12 months</option>
            </Select>
            {canAccess(me.data, "orders") && (
              // Plain link: the API streams the CSV with the session cookie attached.
              <a href={`${API_BASE_URL}/admin/reports/orders.csv?days=${days}`}>
                <Button size="sm" variant="secondary" type="button">
                  <Download className="h-3.5 w-3.5" /> Export Orders CSV
                </Button>
              </a>
            )}
          </>
        }
      />

      <QueryState query={dashboard}>
        {(d) => (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: "Total Sales", value: formatPhp(d.totalSalesPhp), note: `Last ${d.days} days` },
                { label: "Orders", value: String(d.orderCount), note: "Excluding cancelled" },
                { label: "Average Order", value: formatPhp(d.averageOrderPhp), note: "PHP, VAT inclusive" },
                { label: "Awaiting Payment Check", value: String(d.pendingVerifications), note: "Bank transfer proofs" },
              ].map((kpi) => (
                <Card key={kpi.label} className="p-5">
                  <div className="text-xs font-semibold text-foreground-muted">{kpi.label}</div>
                  <div className="tabular-price mt-2 font-heading text-2xl font-bold">{kpi.value}</div>
                  <div className="mt-1 text-[11px] text-foreground-muted">{kpi.note}</div>
                </Card>
              ))}
            </div>

            {d.ordersByStatus.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {d.ordersByStatus.map((s) => (
                  <Badge key={s.status} variant={STATUS_BADGE[s.status] ?? "default"}>
                    {s.status}: {s.count}
                  </Badge>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <Card className="p-5">
                <div className="flex items-center gap-2 font-heading text-base font-bold">
                  <AlertTriangle className="h-4 w-4 text-amber" /> Low Stock ({d.lowStock.length})
                </div>
                <div className="mt-4 space-y-2 text-sm">
                  {d.lowStock.length === 0 && <p className="text-xs text-foreground-muted">Every variant is above its reorder level.</p>}
                  {d.lowStock.map((item) => (
                    <div key={item.sku} className="flex items-center justify-between gap-3 rounded-input border border-border px-4 py-2.5">
                      <div className="min-w-0">
                        <div className="truncate font-semibold">{item.product}</div>
                        <div className="font-mono text-xs text-foreground-muted">{item.sku} · reorder at {item.reorderLevel}</div>
                      </div>
                      <Badge variant={item.available === 0 ? "danger" : "amber"}>{item.available} left</Badge>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-5">
                <div className="flex items-center gap-2 font-heading text-base font-bold">
                  <Clock className="h-4 w-4 text-[var(--accent)]" /> Recent Orders
                </div>
                <div className="mt-4 space-y-2 text-sm">
                  {d.recentOrders.length === 0 && <p className="text-xs text-foreground-muted">No orders yet. They appear here as soon as shoppers check out.</p>}
                  {d.recentOrders.map((o) => (
                    <Link
                      key={o.id}
                      href={canAccess(me.data, "orders") ? `/admin/orders?open=${o.id}` : "/admin"}
                      className="flex items-center justify-between gap-3 rounded-input border border-border px-4 py-2.5 hover:border-[var(--accent)]"
                    >
                      <div>
                        <div className="font-mono text-xs font-semibold">{o.orderNumber}</div>
                        <div className="text-[11px] text-foreground-muted">{formatDateTime(o.createdAt)}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="tabular-price text-xs font-semibold">{formatPhp(o.totalPhp)}</span>
                        <Badge variant={STATUS_BADGE[o.status] ?? "default"}>{o.status}</Badge>
                      </div>
                    </Link>
                  ))}
                </div>
              </Card>
            </div>
          </>
        )}
      </QueryState>
    </div>
  );
}
