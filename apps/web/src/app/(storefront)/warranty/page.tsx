"use client";

import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiFetch, messageOf } from "@/lib/api";
import { isValidPhMobile, normalizePhMobile } from "@/lib/phone";
import { useStore } from "@/components/providers/store-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/ui/field";
import { Card } from "@/components/ui/card";

export default function WarrantyPage() {
  const { settings } = useStore();
  const [form, setForm] = useState({ orderNumber: "", serialOrImei: "", customerEmail: "", customerMobile: "", issueSummary: "" });
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const submit = useMutation({
    mutationFn: () =>
      apiFetch("/support/warranty", {
        body: {
          ...form,
          orderNumber: form.orderNumber.trim().toUpperCase(),
          serialOrImei: form.serialOrImei.trim() || null,
          customerMobile: normalizePhMobile(form.customerMobile),
        },
      }),
    onError: (err) => setError(messageOf(err)),
  });

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="font-heading text-3xl font-bold">Warranty Claim</h1>
      <p className="mt-1 whitespace-pre-line text-sm text-foreground-muted">{settings.warrantyTerms}</p>
      <Card className="mt-6 p-6">
        {submit.isSuccess ? (
          <p role="status" className="text-sm font-semibold text-success">
            Warranty claim logged. Our support team will email {form.customerEmail} with inspection instructions.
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
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Order number">
                <Input required maxLength={40} className="font-mono" placeholder="RG-20261205-AB12CD34" value={form.orderNumber} onChange={(e) => set({ orderNumber: e.target.value })} />
              </Field>
              <Field label="Serial / IMEI (optional)">
                <Input maxLength={64} value={form.serialOrImei} onChange={(e) => set({ serialOrImei: e.target.value })} />
              </Field>
              <Field label="Email used at checkout">
                <Input required type="email" autoComplete="email" value={form.customerEmail} onChange={(e) => set({ customerEmail: e.target.value })} />
              </Field>
              <Field label="Mobile (+63 9XX XXX XXXX)">
                <Input required type="tel" autoComplete="tel" value={form.customerMobile} onChange={(e) => set({ customerMobile: e.target.value })} />
              </Field>
            </div>
            <Field label="What’s wrong with the device?">
              <Textarea required rows={3} maxLength={2000} value={form.issueSummary} onChange={(e) => set({ issueSummary: e.target.value })} />
            </Field>
            {error && <p role="alert" className="text-xs font-semibold text-danger">{error}</p>}
            <Button type="submit" variant="primary" className="w-full" disabled={submit.isPending}>
              {submit.isPending ? "Submitting…" : "Submit Warranty Claim"}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
