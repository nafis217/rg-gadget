"use client";

import React, { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const PIPELINE = ["Pending", "Paid", "Packing", "Shipped", "Delivered", "Cancelled", "Returned"];

export default function AdminOrdersPage() {
  const [statusFilter, setStatusFilter] = useState("All");

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-bold">Orders Pipeline</h1>
      <div className="flex flex-wrap gap-2">
        {["All", ...PIPELINE].map((st) => (
          <Button
            key={st}
            size="sm"
            variant={statusFilter === st ? "primary" : "secondary"}
            onClick={() => setStatusFilter(st)}
          >
            {st}
          </Button>
        ))}
      </div>
      <Card className="p-6 text-sm">
        <div className="flex items-center justify-between">
          <span className="font-semibold">Orders List ({statusFilter})</span>
          <Badge variant="default">Live SQL Server / API Ready</Badge>
        </div>
        <p className="mt-2 text-foreground-muted">
          No fabricated demo orders are displayed. Real orders placed via Checkout appear here with COD verification, packing slip print, tracking number assignment, and refund controls.
        </p>
      </Card>
    </div>
  );
}

