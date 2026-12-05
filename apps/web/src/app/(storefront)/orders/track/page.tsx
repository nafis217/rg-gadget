"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

export default function TrackOrderPage() {
  const [orderNumber, setOrderNumber] = useState("");
  const [email, setEmail] = useState("");
  const [checked, setChecked] = useState(false);

  return (
    <div className="mx-auto max-w-xl px-4 py-10 sm:px-6">
      <h1 className="font-heading text-3xl font-bold">Track Your Order</h1>
      <p className="mt-1 text-sm text-foreground-muted">
        Enter your RG Gadget order number and checkout email.
      </p>
      <Card className="mt-6 p-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setChecked(true);
          }}
          className="space-y-4"
        >
          <Input required value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} placeholder="Order Number (e.g. RG-20261205-1234)" />
          <Input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email Address" />
          <Button type="submit" className="w-full">Check Status</Button>
        </form>
        {checked && (
          <div className="mt-5 rounded-input border border-border bg-surface p-4 text-xs">
            <p className="font-semibold">Status for {orderNumber}: Pending / Sandbox Mode</p>
            <p className="mt-1 text-foreground-muted">Connect the ASP.NET Core API to view live shipment tracking updates.</p>
          </div>
        )}
      </Card>
    </div>
  );
}

