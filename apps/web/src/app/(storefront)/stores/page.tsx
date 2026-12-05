"use client";

import React from "react";
import { MapPin, Phone, Clock } from "lucide-react";
import { useStore } from "@/components/providers/store-provider";
import { Card } from "@/components/ui/card";

export default function StoresPage() {
  const { settings } = useStore();
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="font-heading text-3xl font-bold">Store & Pickup Hub</h1>
      <p className="mt-1 text-sm text-foreground-muted">
        Details are managed in Admin Settings.
      </p>
      <Card className="mt-6 space-y-3 p-6 text-sm">
        <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-[var(--accent)]" /> Address: {settings.storeAddress}</div>
        <div className="flex items-center gap-2"><Phone className="h-4 w-4 text-[var(--accent)]" /> Phone: {settings.phone}</div>
        <div className="flex items-center gap-2"><Clock className="h-4 w-4 text-[var(--accent)]" /> Hours: [PLACEHOLDER — SET IN ADMIN]</div>
      </Card>
    </div>
  );
}

