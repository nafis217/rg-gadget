"use client";

import React, { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

export default function AccountPage() {
  const [dpaEmail, setDpaEmail] = useState("");
  const [dpaType, setDpaType] = useState("Deletion");
  const [dpaSubmitted, setDpaSubmitted] = useState(false);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="font-heading text-3xl font-bold">Your Orbit Account</h1>
      <p className="mt-1 text-sm text-foreground-muted">
        Manage saved addresses, order history, and your Data Privacy Act of 2012 rights.
      </p>

      <Card className="mt-6 p-6">
        <div className="flex items-center gap-2 font-heading text-lg font-bold">
          <ShieldCheck className="h-5 w-5 text-[var(--accent)]" />
          Data Privacy Act of 2012 — Export or Deletion Request
        </div>
        <p className="mt-1 text-xs text-foreground-muted">
          Under Republic Act No. 10173, you may request a copy or permanent deletion of your personal data.
        </p>
        {dpaSubmitted ? (
          <p className="mt-4 text-sm font-semibold text-success">
            Your {dpaType} request has been logged for {dpaEmail}.
          </p>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setDpaSubmitted(true);
            }}
            className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3"
          >
            <Input
              type="email"
              required
              value={dpaEmail}
              onChange={(e) => setDpaEmail(e.target.value)}
              placeholder="Your email"
            />
            <select
              value={dpaType}
              onChange={(e) => setDpaType(e.target.value)}
              className="h-11 rounded-input border border-border bg-surface-2 px-3 text-sm"
            >
              <option value="Deletion">Data Deletion</option>
              <option value="Export">Data Export</option>
              <option value="ConsentWithdraw">Withdraw Consent</option>
            </select>
            <Button type="submit">Submit Request</Button>
          </form>
        )}
      </Card>
    </div>
  );
}

