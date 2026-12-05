"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Coupon, MarketingToggles } from "@/lib/admin-api";
import { formatPhp } from "@/lib/currency";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Field } from "@/components/ui/field";
import { PageHeader, QueryState, useAdminMutation } from "@/components/admin/admin-kit";

const TOGGLES_KEY = ["admin", "marketing", "toggles"];
const COUPONS_KEY = ["admin", "marketing", "coupons"];

export default function AdminMarketingPage() {
  const toggles = useQuery({ queryKey: TOGGLES_KEY, queryFn: () => apiFetch<MarketingToggles>("/admin/marketing/toggles") });
  const save = useAdminMutation(
    (next: MarketingToggles) => apiFetch("/admin/marketing/toggles", { method: "PUT", body: next }),
    { invalidate: [TOGGLES_KEY, ["storefront-config"]], success: "Saved. Shoppers see the change on their next page load." }
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Marketing & Pop-up Builder" description="Pop-ups never show on checkout or in the back office." />

      <QueryState query={toggles}>
        {(t) => (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <ToggleCard
              title="Spin-the-Orbit Reward Wheel"
              description="The server picks the prize using weighted odds; shoppers see the odds and terms before spinning. One spin per visitor session."
              enabled={t.spinWheelEnabled}
              disabled={save.isPending}
              onChange={(v) => save.mutate({ ...t, spinWheelEnabled: v })}
            />
            <ToggleCard
              title="Recent-Order Toast"
              description="Shows real paid orders only, anonymised to product and city (never names). Nothing shows if there are no recent orders."
              enabled={t.recentOrderToastEnabled}
              disabled={save.isPending}
              onChange={(v) => save.mutate({ ...t, recentOrderToastEnabled: v })}
            />
          </div>
        )}
      </QueryState>
      {save.notice}

      <Coupons />
    </div>
  );
}

function ToggleCard({ title, description, enabled, disabled, onChange }: {
  title: string; description: string; enabled: boolean; disabled: boolean; onChange: (v: boolean) => void;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-heading text-base font-bold">{title}</h2>
        <Badge variant={enabled ? "success" : "default"}>{enabled ? "Enabled" : "Off"}</Badge>
      </div>
      <p className="mt-2 text-xs text-foreground-muted">{description}</p>
      <label className="mt-4 flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={enabled} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
        Enable on storefront
      </label>
    </Card>
  );
}

function Coupons() {
  const coupons = useQuery({ queryKey: COUPONS_KEY, queryFn: () => apiFetch<Coupon[]>("/admin/marketing/coupons") });
  const blank = { code: "", discountType: "FixedPhp", discountValue: "", minSpendPhp: "0", maxUses: "", endsAt: "" };
  const [form, setForm] = useState(blank);
  const set = (patch: Partial<typeof blank>) => setForm((f) => ({ ...f, ...patch }));

  const create = useAdminMutation(
    () => apiFetch("/admin/marketing/coupons", {
      body: {
        code: form.code,
        discountType: form.discountType,
        discountValue: Number(form.discountValue),
        minSpendPhp: Number(form.minSpendPhp) || 0,
        maxUses: form.maxUses ? Number(form.maxUses) : null,
        startsAt: null,
        endsAt: form.endsAt ? new Date(`${form.endsAt}T23:59:59+08:00`).toISOString() : null,
      },
    }),
    { invalidate: [COUPONS_KEY], success: "Coupon created." }
  );
  const setActive = useAdminMutation(
    ({ id, isActive }: { id: string; isActive: boolean }) => apiFetch(`/admin/marketing/coupons/${id}`, { method: "PATCH", body: { isActive } }),
    { invalidate: [COUPONS_KEY] }
  );

  return (
    <Card className="p-5">
      <h2 className="font-heading text-base font-bold">Coupons</h2>
      <form
        className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-6"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate(undefined, { onSuccess: () => setForm(blank) });
        }}
      >
        <Field label="Code">
          <Input value={form.code} onChange={(e) => set({ code: e.target.value.toUpperCase() })} required minLength={3} maxLength={32} className="font-mono" />
        </Field>
        <Field label="Type">
          <Select value={form.discountType} onChange={(e) => set({ discountType: e.target.value })}>
            <option value="FixedPhp">₱ off</option>
            <option value="Percentage">% off</option>
          </Select>
        </Field>
        <Field label={form.discountType === "Percentage" ? "Percent" : "Amount (₱)"}>
          <Input type="number" min={1} max={form.discountType === "Percentage" ? 100 : undefined} step="0.01" value={form.discountValue} onChange={(e) => set({ discountValue: e.target.value })} required />
        </Field>
        <Field label="Min. spend (₱)">
          <Input type="number" min={0} value={form.minSpendPhp} onChange={(e) => set({ minSpendPhp: e.target.value })} />
        </Field>
        <Field label="Max uses" hint="Blank = unlimited">
          <Input type="number" min={1} value={form.maxUses} onChange={(e) => set({ maxUses: e.target.value })} />
        </Field>
        <Field label="Ends (PH date)" hint="Blank = no end">
          <Input type="date" value={form.endsAt} onChange={(e) => set({ endsAt: e.target.value })} />
        </Field>
        <div className="flex items-center gap-3 sm:col-span-3 lg:col-span-6">
          <Button type="submit" size="sm" disabled={create.isPending}><Plus className="h-3.5 w-3.5" /> Create Coupon</Button>
          {create.notice}
        </div>
      </form>

      <div className="mt-5">
        <QueryState query={coupons}>
          {(list) =>
            list.length === 0 ? (
              <p className="text-xs text-foreground-muted">No coupons yet.</p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {list.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                    <div>
                      <span className="font-mono font-bold">{c.code}</span>
                      <span className="ml-2 text-xs text-foreground-muted">
                        {c.discountType === "Percentage" ? `${c.discountValue}% off` : `${formatPhp(c.discountValue)} off`}
                        {c.minSpendPhp > 0 && ` · min ${formatPhp(c.minSpendPhp)}`}
                        {` · used ${c.usedCount}${c.maxUses ? `/${c.maxUses}` : ""}`}
                        {c.endsAt && ` · ends ${new Date(c.endsAt).toLocaleDateString("en-PH", { timeZone: "Asia/Manila" })}`}
                      </span>
                    </div>
                    <label className="flex items-center gap-2 text-xs font-medium">
                      <input type="checkbox" checked={c.isActive} disabled={setActive.isPending} onChange={(e) => setActive.mutate({ id: c.id, isActive: e.target.checked })} />
                      Active
                    </label>
                  </li>
                ))}
              </ul>
            )
          }
        </QueryState>
        {setActive.notice}
      </div>
    </Card>
  );
}
