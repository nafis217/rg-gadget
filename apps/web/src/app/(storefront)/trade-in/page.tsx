"use client";

import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiFetch, messageOf } from "@/lib/api";
import { isValidPhMobile, normalizePhMobile } from "@/lib/phone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/ui/field";
import { Card } from "@/components/ui/card";

export default function TradeInPage() {
  const [form, setForm] = useState({ customerName: "", customerEmail: "", customerMobile: "", deviceModel: "", conditionNotes: "" });
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const submit = useMutation({
    mutationFn: () => apiFetch("/support/trade-in", { body: { ...form, customerMobile: normalizePhMobile(form.customerMobile) } }),
    onError: (err) => setError(messageOf(err)),
  });

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="font-heading text-3xl font-bold">Trade-In Request</h1>
      <p className="mt-1 text-sm text-foreground-muted">
        Upgrade to your next iPhone, MacBook, or DJI drone. Tell us about your device and we’ll send a peso valuation.
      </p>
      <Card className="mt-6 p-6">
        {submit.isSuccess ? (
          <p role="status" className="text-sm font-semibold text-success">
            Trade-in request submitted! Our team will send a valuation to {form.customerEmail}.
          </p>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setError(null);
              if (!isValidPhMobile(form.customerMobile)) return setError("Please enter a valid Philippine mobile number (+63 9XX XXX XXXX).");
              submit.mutate();
            }}
            className="space-y-4"
          >
            <Field label="Full name">
              <Input required autoComplete="name" maxLength={120} value={form.customerName} onChange={(e) => set({ customerName: e.target.value })} />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Email">
                <Input required type="email" autoComplete="email" value={form.customerEmail} onChange={(e) => set({ customerEmail: e.target.value })} />
              </Field>
              <Field label="Mobile (+63 9XX XXX XXXX)">
                <Input required type="tel" autoComplete="tel" value={form.customerMobile} onChange={(e) => set({ customerMobile: e.target.value })} />
              </Field>
            </div>
            <Field label="Device model">
              <Input required maxLength={200} placeholder="e.g. iPhone 14 Pro 256GB" value={form.deviceModel} onChange={(e) => set({ deviceModel: e.target.value })} />
            </Field>
            <Field label="Condition">
              <Textarea
                required
                rows={3}
                maxLength={2000}
                placeholder="Battery health, scratches or dents, box and accessories included"
                value={form.conditionNotes}
                onChange={(e) => set({ conditionNotes: e.target.value })}
              />
            </Field>
            {error && <p role="alert" className="text-xs font-semibold text-danger">{error}</p>}
            <Button type="submit" variant="primary" className="w-full" disabled={submit.isPending}>
              {submit.isPending ? "Submitting…" : "Submit Trade-In Request"}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
