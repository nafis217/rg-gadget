"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

export default function TradeInPage() {
  const [submitted, setSubmitted] = useState(false);

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="font-heading text-3xl font-bold">Trade-In Request</h1>
      <p className="mt-1 text-sm text-foreground-muted">
        Upgrade to your next iPhone, MacBook, or DJI drone. Submit your device details for a peso valuation.
      </p>
      <Card className="mt-6 p-6">
        {submitted ? (
          <p className="text-sm font-semibold text-success">
            Trade-in request submitted! Our team will send a valuation to your email and +63 mobile.
          </p>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSubmitted(true);
            }}
            className="space-y-4"
          >
            <Input required placeholder="Full Name" />
            <Input required type="email" placeholder="Email Address" />
            <Input required placeholder="Mobile (+63 9XX XXX XXXX)" />
            <Input required placeholder="Device Model (e.g. iPhone 14 Pro 256GB)" />
            <textarea
              required
              rows={3}
              placeholder="Condition notes (battery health, scratches, box/accessories included)"
              className="w-full rounded-input border border-border bg-surface-2 p-3 text-sm"
            />
            <Button type="submit" variant="primary" className="w-full">Submit Trade-In Request</Button>
          </form>
        )}
      </Card>
    </div>
  );
}

