"use client";

import React, { useState } from "react";
import { Save } from "lucide-react";
import { useStore } from "@/components/providers/store-provider";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function AdminSettingsPage() {
  const { settings, updateSettings } = useStore();
  const [form, setForm] = useState(settings);
  const [saved, setSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(form);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold">Store Settings (Business Details, Payments & Shipping)</h1>
        <p className="text-xs text-foreground-muted">
          Unknown business details default to [PLACEHOLDER — SET IN ADMIN] and are never invented.
        </p>
      </div>

      <Card className="p-6">
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold">Legal Business Name</label>
            <Input value={form.legalName} onChange={(e) => setForm({ ...form, legalName: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">DTI Registration Number</label>
            <Input value={form.dtiNumber} onChange={(e) => setForm({ ...form, dtiNumber: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold">Physical Store / Pickup Address</label>
            <Input value={form.storeAddress} onChange={(e) => setForm({ ...form, storeAddress: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Official Contact Phone (+63)</label>
            <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Official Support Email</label>
            <Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold">Store Warranty Terms</label>
            <Input value={form.warrantyTerms} onChange={(e) => setForm({ ...form, warrantyTerms: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">COD Maximum Order (PHP)</label>
            <Input type="number" value={form.codMaxPhp} onChange={(e) => setForm({ ...form, codMaxPhp: Number(e.target.value) })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Free Shipping Threshold (PHP)</label>
            <Input type="number" value={form.freeShippingThresholdPhp} onChange={(e) => setForm({ ...form, freeShippingThresholdPhp: Number(e.target.value) })} />
          </div>
          <div className="sm:col-span-2 flex items-center gap-3">
            <Button type="submit"><Save className="h-4 w-4" /> Save Settings</Button>
            {saved && <span className="text-xs font-semibold text-success">Settings saved!</span>}
          </div>
        </form>
      </Card>
    </div>
  );
}

