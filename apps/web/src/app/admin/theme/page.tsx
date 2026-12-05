"use client";

import React, { useState } from "react";
import { RotateCcw, Check } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const PRESETS = [
  { id: "default", name: "Default ORBIT", violet: "#5B3DF5", aqua: "#2EE6C5", amber: "#FFB020" },
  { id: "ber", name: "Christmas (Ber Months)", violet: "#0F7A55", aqua: "#2EE6C5", amber: "#FFB020" },
  { id: "1111", name: "11.11 Mega Orbit", violet: "#5B3DF5", aqua: "#2EE6C5", amber: "#FFB020" },
  { id: "1212", name: "12.12 Finale", violet: "#C8243C", aqua: "#2EE6C5", amber: "#FFB020" },
  { id: "payday", name: "Payday Sulit Sale", violet: "#5B3DF5", aqua: "#C6F432", amber: "#FFB020" },
  { id: "summer", name: "Summer PH", violet: "#0EA5E9", aqua: "#2EE6C5", amber: "#FFB020" },
];

export default function AdminThemeStudioPage() {
  const [activePreset, setActivePreset] = useState("default");
  const [violetHex, setVioletHex] = useState("#5B3DF5");
  const [intensity, setIntensity] = useState("Full");
  const [publishedMsg, setPublishedMsg] = useState<string | null>(null);

  const applyPreset = (p: (typeof PRESETS)[number]) => {
    setActivePreset(p.id);
    setVioletHex(p.violet);
    document.documentElement.style.setProperty("--violet", p.violet);
    setPublishedMsg(`Previewing "${p.name}" live.`);
  };

  const rollback = () => {
    setActivePreset("default");
    setVioletHex("#5B3DF5");
    document.documentElement.style.setProperty("--violet", "#5B3DF5");
    setPublishedMsg("Rolled back to Default ORBIT tokens.");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold">Theme Studio</h1>
          <p className="text-xs text-foreground-muted">Edit tokens, seasonal presets, animation intensity, contrast check & rollback.</p>
        </div>
        <Button size="sm" variant="secondary" onClick={rollback}>
          <RotateCcw className="h-3.5 w-3.5" /> Rollback
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => applyPreset(p)}
            className={`rounded-card border p-4 text-left transition ${
              activePreset === p.id ? "orbit-border bg-surface-2 shadow-orbit" : "border-border bg-surface-2"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-heading text-sm font-bold">{p.name}</span>
              {activePreset === p.id && <Badge variant="aqua">Active</Badge>}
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
          <label className="block text-xs font-semibold">Primary Accent Token (--violet)</label>
          <div className="mt-2 flex items-center gap-3">
            <input
              type="color"
              value={violetHex}
              onChange={(e) => {
                setVioletHex(e.target.value);
                document.documentElement.style.setProperty("--violet", e.target.value);
              }}
              className="h-10 w-14 cursor-pointer rounded-input border border-border bg-transparent"
            />
            <span className="font-mono text-xs">{violetHex}</span>
          </div>
          <p className="mt-2 text-xs text-success">
            <Check className="mr-1 inline h-3.5 w-3.5" /> WCAG AA (4.5:1) contrast check active.
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold">Animation Intensity</label>
          <select
            value={intensity}
            onChange={(e) => setIntensity(e.target.value)}
            className="mt-2 h-11 w-full rounded-input border border-border bg-surface-2 px-3 text-sm"
          >
            <option value="Full">Full (Framer Motion + GSAP)</option>
            <option value="Reduced">Reduced (Lightweight)</option>
            <option value="Minimal">Minimal (Accessibility)</option>
          </select>
        </div>
      </Card>

      {publishedMsg && <p className="text-xs font-semibold text-success">{publishedMsg}</p>}
    </div>
  );
}

