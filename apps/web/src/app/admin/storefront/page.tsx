"use client";

import React, { useState } from "react";
import { ArrowUp, ArrowDown, Eye, EyeOff } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const INITIAL_SECTIONS = [
  { key: "hero_orbit", title: "Orbit Hero", visible: true },
  { key: "category_bento", title: "Category Bento Grid", visible: true },
  { key: "trust_strip", title: "Trust Strip", visible: true },
  { key: "flash_deals", title: "Flash Deals", visible: true },
  { key: "new_arrivals", title: "New Arrivals & Pre-Orders", visible: true },
  { key: "dji_story", title: "DJI Cinematic Scroll Story", visible: true },
  { key: "fitness_zone", title: "Fitness Zone", visible: true },
  { key: "gadget_quiz", title: "Find My Gadget Quiz", visible: true },
  { key: "reviews_faq", title: "Compare, Trade-In, Reviews & FAQ", visible: true },
];

export default function AdminStorefrontBuilderPage() {
  const [sections, setSections] = useState(INITIAL_SECTIONS);

  const move = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= sections.length) return;
    const copy = [...sections];
    [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
    setSections(copy);
  };

  const toggle = (idx: number) => {
    setSections((prev) => prev.map((s, i) => (i === idx ? { ...s, visible: !s.visible } : s)));
  };

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-bold">Storefront Section Builder</h1>
      <p className="text-sm text-foreground-muted">Reorder or show/hide homepage sections without code.</p>
      <Card className="space-y-2 p-5">
        {sections.map((s, idx) => (
          <div key={s.key} className="flex items-center justify-between rounded-input border border-border px-4 py-3 text-sm">
            <span className={s.visible ? "font-semibold" : "text-foreground-muted line-through"}>
              {idx + 1}. {s.title}
            </span>
            <div className="flex items-center gap-1.5">
              <Button size="icon" variant="secondary" onClick={() => move(idx, -1)} aria-label="Move up"><ArrowUp className="h-3.5 w-3.5" /></Button>
              <Button size="icon" variant="secondary" onClick={() => move(idx, 1)} aria-label="Move down"><ArrowDown className="h-3.5 w-3.5" /></Button>
              <Button size="icon" variant="secondary" onClick={() => toggle(idx)} aria-label="Toggle visibility">
                {s.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              </Button>
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
}

