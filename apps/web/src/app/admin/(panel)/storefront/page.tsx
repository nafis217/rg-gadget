"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowUp, ArrowDown, Eye, EyeOff, Save, RotateCcw } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Section } from "@/lib/admin-api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader, QueryState, useAdminMutation } from "@/components/admin/admin-kit";

const SECTIONS_KEY = ["admin", "storefront", "sections"];

export default function AdminStorefrontBuilderPage() {
  const sections = useQuery({ queryKey: SECTIONS_KEY, queryFn: () => apiFetch<Section[]>("/admin/storefront/sections") });
  return (
    <div className="space-y-6">
      <PageHeader title="Storefront Section Builder" description="Reorder or show/hide homepage sections, then save to publish." />
      <QueryState query={sections}>{(saved) => <SectionEditor key={JSON.stringify(saved)} saved={saved} />}</QueryState>
    </div>
  );
}

function SectionEditor({ saved }: { saved: Section[] }) {
  const [sections, setSections] = useState(saved);
  const dirty = JSON.stringify(sections) !== JSON.stringify(saved);
  const save = useAdminMutation(
    () => apiFetch("/admin/storefront/sections", { method: "PUT", body: sections }),
    { invalidate: [SECTIONS_KEY, ["storefront-config"]], success: "Published to the homepage." }
  );

  const move = (idx: number, dir: -1 | 1) => {
    const next = idx + dir;
    if (next < 0 || next >= sections.length) return;
    const copy = [...sections];
    [copy[idx], copy[next]] = [copy[next], copy[idx]];
    setSections(copy);
  };

  return (
    <>
      <Card className="space-y-2 p-5">
        {sections.map((s, idx) => (
          <div key={s.key} className="flex items-center justify-between rounded-input border border-border px-4 py-3 text-sm">
            <span className={s.visible ? "font-semibold" : "text-foreground-muted line-through"}>
              {idx + 1}. {s.title}
            </span>
            <div className="flex items-center gap-1.5">
              <Button size="icon" variant="secondary" onClick={() => move(idx, -1)} disabled={idx === 0} aria-label={`Move ${s.title} up`}><ArrowUp className="h-3.5 w-3.5" /></Button>
              <Button size="icon" variant="secondary" onClick={() => move(idx, 1)} disabled={idx === sections.length - 1} aria-label={`Move ${s.title} down`}><ArrowDown className="h-3.5 w-3.5" /></Button>
              <Button
                size="icon"
                variant="secondary"
                onClick={() => setSections((prev) => prev.map((x, i) => (i === idx ? { ...x, visible: !x.visible } : x)))}
                aria-label={s.visible ? `Hide ${s.title}` : `Show ${s.title}`}
                aria-pressed={!s.visible}
              >
                {s.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              </Button>
            </div>
          </div>
        ))}
      </Card>
      <div className="flex items-center gap-3">
        <Button onClick={() => save.mutate(undefined)} disabled={!dirty || save.isPending}>
          <Save className="h-4 w-4" /> {save.isPending ? "Saving…" : "Save & Publish"}
        </Button>
        <Button variant="secondary" onClick={() => setSections(saved)} disabled={!dirty}>
          <RotateCcw className="h-4 w-4" /> Discard changes
        </Button>
        {save.notice}
      </div>
    </>
  );
}
