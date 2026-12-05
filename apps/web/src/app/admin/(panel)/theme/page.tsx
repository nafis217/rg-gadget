"use client";

import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RotateCcw, Check, AlertTriangle, Upload } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatDateTime, type ThemeVersion } from "@/lib/admin-api";
import { contrastRatio } from "@/lib/contrast";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/select";
import { PageHeader, QueryState, useAdminMutation } from "@/components/admin/admin-kit";

const THEME_KEY = ["admin", "theme"];

const PRESETS = [
  { id: "mono", name: "Monochrome (Default)", violet: "#0A0A0A", aqua: "#E5E5E5", amber: "#F5A524" },
  { id: "default", name: "Violet", violet: "#5B3DF5", aqua: "#2EE6C5", amber: "#FFB020" },
  { id: "ber", name: "Christmas (Ber Months)", violet: "#0F7A55", aqua: "#2EE6C5", amber: "#FFB020" },
  { id: "1111", name: "11.11 Mega Orbit", violet: "#5B3DF5", aqua: "#2EE6C5", amber: "#FFB020" },
  { id: "1212", name: "12.12 Finale", violet: "#C8243C", aqua: "#2EE6C5", amber: "#FFB020" },
  { id: "payday", name: "Payday Sulit Sale", violet: "#5B3DF5", aqua: "#C6F432", amber: "#FFB020" },
  { id: "summer", name: "Summer PH", violet: "#0369A1", aqua: "#2EE6C5", amber: "#FFB020" },
];

export default function AdminThemeStudioPage() {
  const versions = useQuery({ queryKey: THEME_KEY, queryFn: () => apiFetch<ThemeVersion[]>("/admin/theme") });
  return (
    <div className="space-y-6">
      <QueryState query={versions}>
        {(list) => <ThemeEditor key={list[0]?.id ?? "none"} versions={list} />}
      </QueryState>
    </div>
  );
}

function ThemeEditor({ versions }: { versions: ThemeVersion[] }) {
  const live = versions.find((v) => v.status === "Published") ?? versions[0];
  const [presetId, setPresetId] = useState(live?.presetKey ?? "mono");
  const [violet, setViolet] = useState(live?.violet ?? "#0A0A0A");
  const [intensity, setIntensity] = useState(live?.animationIntensity ?? "Full");
  const invalidate = [THEME_KEY, ["storefront-config"]];

  // Live preview inside the back office; restored to the published colour when leaving the page.
  useEffect(() => {
    document.documentElement.style.setProperty("--violet", violet);
  }, [violet]);
  useEffect(() => {
    const published = live?.violet ?? "#0A0A0A";
    return () => document.documentElement.style.setProperty("--violet", published);
  }, [live?.violet]);

  const presetName = PRESETS.find((p) => p.id === presetId)?.name ?? "Custom";
  const publish = useAdminMutation(
    () => apiFetch<{ version: number }>("/admin/theme/publish", {
      body: { name: presetName, presetKey: presetId, violet, animationIntensity: intensity },
    }),
    { invalidate, success: (r) => `Published as version ${r.version}.` }
  );
  const rollback = useAdminMutation(() => apiFetch<{ version: number }>("/admin/theme/rollback", { method: "POST" }), {
    invalidate,
    success: "Rolled back to the previous version.",
  });

  // White text on the accent colour (buttons, active nav) must meet WCAG AA for normal text.
  const ratio = contrastRatio(violet, "#FFFFFF");
  const passes = ratio >= 4.5;
  const dirty = violet.toUpperCase() !== (live?.violet ?? "").toUpperCase() || intensity !== live?.animationIntensity;

  return (
    <>
      <PageHeader
        title="Theme Studio"
        description={live ? `Live: version ${live.version} (${live.name}), published ${live.publishedAt ? formatDateTime(live.publishedAt) : "—"}` : "No theme published yet."}
        actions={
          <Button size="sm" variant="secondary" onClick={() => rollback.mutate(undefined)} disabled={rollback.isPending || versions.length < 2}>
            <RotateCcw className="h-3.5 w-3.5" /> Roll back
          </Button>
        }
      />
      {rollback.notice}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => { setPresetId(p.id); setViolet(p.violet); }}
            aria-pressed={presetId === p.id}
            className={`rounded-card border p-4 text-left transition ${presetId === p.id ? "orbit-border bg-surface-2 shadow-orbit" : "border-border bg-surface-2"}`}
          >
            <div className="flex items-center justify-between">
              <span className="font-heading text-sm font-bold">{p.name}</span>
              {presetId === p.id && <Badge variant="aqua">Selected</Badge>}
            </div>
            <div className="mt-3 flex gap-2">
              <span className="h-5 w-5 rounded-full" style={{ backgroundColor: p.violet }} />
              <span className="h-5 w-5 rounded-full" style={{ backgroundColor: p.aqua }} />
              <span className="h-5 w-5 rounded-full" style={{ backgroundColor: p.amber }} />
            </div>
          </button>
        ))}
      </div>

      <Card className="grid grid-cols-1 gap-5 p-6 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold" htmlFor="accent">Primary Accent Token (--violet)</label>
          <div className="mt-2 flex items-center gap-3">
            <input
              id="accent"
              type="color"
              value={violet}
              onChange={(e) => { setViolet(e.target.value.toUpperCase()); setPresetId("custom"); }}
              className="h-10 w-14 cursor-pointer rounded-input border border-border bg-transparent"
            />
            <span className="font-mono text-xs">{violet}</span>
          </div>
          <p className={`mt-2 text-xs ${passes ? "text-success" : "text-danger"}`}>
            {passes ? <Check className="mr-1 inline h-3.5 w-3.5" /> : <AlertTriangle className="mr-1 inline h-3.5 w-3.5" />}
            White text contrast {ratio.toFixed(2)}:1 — {passes ? "passes WCAG AA (4.5:1)" : "fails WCAG AA (needs 4.5:1). Pick a darker colour."}
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold" htmlFor="intensity">Animation Intensity</label>
          <Select id="intensity" value={intensity} onChange={(e) => setIntensity(e.target.value)} className="mt-2">
            <option value="Full">Full (Framer Motion + GSAP)</option>
            <option value="Reduced">Reduced (Lightweight)</option>
            <option value="Minimal">Minimal (Accessibility)</option>
          </Select>
          <p className="mt-2 text-[11px] text-foreground-muted">Shoppers with “reduce motion” enabled always get minimal motion.</p>
        </div>
      </Card>

      <div className="flex items-center gap-3">
        <Button onClick={() => publish.mutate(undefined)} disabled={!dirty || !passes || publish.isPending}>
          <Upload className="h-4 w-4" /> {publish.isPending ? "Publishing…" : "Publish Theme"}
        </Button>
        {publish.notice}
      </div>

      <Card className="p-5">
        <h2 className="font-heading text-base font-bold">Version history</h2>
        <ul className="mt-3 divide-y divide-border text-sm">
          {versions.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="flex items-center gap-2">
                <span className="h-4 w-4 rounded-full border border-border" style={{ backgroundColor: v.violet }} />
                v{v.version} · {v.name} · {v.animationIntensity}
              </span>
              <span className="flex items-center gap-2 text-xs text-foreground-muted">
                {v.publishedAt && formatDateTime(v.publishedAt)}
                <Badge variant={v.status === "Published" ? "success" : "default"}>{v.status}</Badge>
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
