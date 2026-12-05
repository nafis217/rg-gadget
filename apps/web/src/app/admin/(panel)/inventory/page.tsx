"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { InventoryRow } from "@/lib/admin-api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { PageHeader, QueryState, useAdminMutation } from "@/components/admin/admin-kit";

const INVENTORY_KEY = ["admin", "inventory"];
const REASONS = ["Stock received", "Stock count correction", "Damaged / defective", "Returned to supplier", "Customer return restocked"];

export default function AdminInventoryPage() {
  const inventory = useQuery({ queryKey: INVENTORY_KEY, queryFn: () => apiFetch<InventoryRow[]>("/admin/inventory") });
  const [filter, setFilter] = useState("");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory by Location"
        description="Available = on hand − reserved for unpaid orders. Reservations expire after 15 minutes if payment is not completed."
      />
      <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter by product or SKU" aria-label="Filter inventory" className="max-w-sm" />
      <Card className="p-5">
        <QueryState query={inventory}>
          {(rows) => {
            const term = filter.trim().toLowerCase();
            const visible = term ? rows.filter((r) => `${r.product} ${r.sku} ${r.variant}`.toLowerCase().includes(term)) : rows;
            if (visible.length === 0) return <p className="text-sm text-foreground-muted">No inventory matches.</p>;
            return (
              <div className="space-y-3">
                {visible.map((row) => <InventoryItem key={row.id} row={row} />)}
              </div>
            );
          }}
        </QueryState>
      </Card>
    </div>
  );
}

function InventoryItem({ row }: { row: InventoryRow }) {
  const [delta, setDelta] = useState("");
  const [reason, setReason] = useState(REASONS[0]);
  const [reorder, setReorder] = useState(String(row.reorderLevel));
  const invalidate = [INVENTORY_KEY, ["admin", "products"], ["admin", "dashboard"], ["catalog"]];

  const adjust = useAdminMutation(
    (d: number) => apiFetch(`/admin/inventory/${row.id}/adjust`, { body: { delta: d, reason } }),
    { invalidate, success: "Stock updated." }
  );
  const saveReorder = useAdminMutation(
    () => apiFetch(`/admin/inventory/${row.id}`, { method: "PATCH", body: { reorderLevel: Number(reorder) } }),
    { invalidate, success: "Reorder level saved." }
  );
  const low = row.available <= row.reorderLevel;

  return (
    <div className="rounded-input border border-border p-3.5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-semibold">{row.product}</span> · <span className="text-foreground-muted">{row.variant}</span>
          <div className="font-mono text-xs text-foreground-muted">{row.sku} · {row.location}</div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge>On hand {row.quantityOnHand}</Badge>
          <Badge variant="aqua">Reserved {row.quantityReserved}</Badge>
          <Badge variant={row.available === 0 ? "danger" : low ? "amber" : "success"}>Available {row.available}</Badge>
        </div>
      </div>
      <form
        className="mt-3 flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const d = Number(delta);
          if (Number.isInteger(d) && d !== 0) adjust.mutate(d, { onSuccess: () => setDelta("") });
        }}
      >
        <Button type="button" size="sm" variant="secondary" disabled={adjust.isPending} onClick={() => adjust.mutate(-1)} aria-label={`Remove one ${row.sku}`}>−1</Button>
        <Button type="button" size="sm" variant="secondary" disabled={adjust.isPending} onClick={() => adjust.mutate(1)} aria-label={`Add one ${row.sku}`}>+1</Button>
        <Input type="number" step={1} value={delta} onChange={(e) => setDelta(e.target.value)} placeholder="± qty" className="h-9 w-24" aria-label={`Adjustment for ${row.sku}`} />
        <Select value={reason} onChange={(e) => setReason(e.target.value)} className="h-9 w-auto text-xs" aria-label="Reason">
          {REASONS.map((r) => <option key={r}>{r}</option>)}
        </Select>
        <Button type="submit" size="sm" disabled={adjust.isPending || !delta}>Apply</Button>
        <span className="ml-auto flex items-center gap-2 text-xs text-foreground-muted">
          Reorder at
          <Input type="number" min={0} value={reorder} onChange={(e) => setReorder(e.target.value)} className="h-9 w-20" aria-label={`Reorder level for ${row.sku}`} />
          <Button type="button" size="sm" variant="ghost" disabled={saveReorder.isPending || Number(reorder) === row.reorderLevel} onClick={() => saveReorder.mutate(undefined)}>Save</Button>
        </span>
      </form>
      <div className="mt-1">{adjust.notice ?? saveReorder.notice}</div>
    </div>
  );
}
