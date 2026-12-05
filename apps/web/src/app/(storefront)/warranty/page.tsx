"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { useStore } from "@/components/providers/store-provider";

export default function WarrantyPage() {
  const { settings } = useStore();
  const [submitted, setSubmitted] = useState(false);

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="font-heading text-3xl font-bold">Warranty Claim</h1>
      <p className="mt-1 text-sm text-foreground-muted">
        Store Warranty Terms: {settings.warrantyTerms}
      </p>
      <Card className="mt-6 p-6">
        {submitted ? (
          <p className="text-sm font-semibold text-success">
            Warranty claim logged. Our support team will reply with inspection instructions.
          </p>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSubmitted(true);
            }}
            className="space-y-4"
          >
            <Input required placeholder="Order Number (e.g. RG-20261205-1234)" />
            <Input placeholder="Serial / IMEI Number (optional)" />
            <Input required type="email" placeholder="Email Address" />
            <Input required placeholder="Mobile (+63 9XX XXX XXXX)" />
            <textarea
              required
              rows={3}
              placeholder="Describe the hardware issue"
              className="w-full rounded-input border border-border bg-surface-2 p-3 text-sm"
            />
            <Button type="submit" variant="primary" className="w-full">Submit Warranty Claim</Button>
          </form>
        )}
      </Card>
    </div>
  );
}

