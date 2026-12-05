"use client";

import React, { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { Loader2, Package, Truck } from "lucide-react";
import { apiFetch, messageOf } from "@/lib/api";
import { useLastOrder } from "@/lib/last-order";
import { formatPhp } from "@/lib/currency";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface TrackedOrder {
  orderNumber: string;
  status: string;
  courierMethod: string;
  totalPhp: number;
  createdAt: string;
  items: { productName: string; variantTitle: string; quantity: number; lineTotalPhp: number }[];
  history: { fromStatus: string | null; toStatus: string; createdAt: string }[];
  shipments: { courier: string; trackingNumber: string | null; estimatedDelivery: string | null; shippedAt: string | null; deliveredAt: string | null }[];
}

const fmt = (iso: string) =>
  new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" }).format(new Date(iso));

function TrackContent() {
  const params = useSearchParams();
  const last = useLastOrder();
  const [orderNumber, setOrderNumber] = useState(params.get("order") ?? "");
  // Until the shopper types an email, pre-fill it from the order they just placed in this tab.
  const [emailInput, setEmailInput] = useState<string | null>(null);
  const email = emailInput ?? (last && last.orderNumber === orderNumber.trim() ? last.email : "");

  const track = useMutation({
    mutationFn: () =>
      apiFetch<TrackedOrder>(`/checkout/track/${encodeURIComponent(orderNumber.trim().toUpperCase())}?email=${encodeURIComponent(email.trim())}`),
  });

  return (
    <div className="mx-auto max-w-xl px-4 py-10 sm:px-6">
      <h1 className="font-heading text-3xl font-bold">Track Your Order</h1>
      <p className="mt-1 text-sm text-foreground-muted">Enter your order number and the email you used at checkout.</p>
      <Card className="mt-6 p-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            track.mutate();
          }}
          className="space-y-4"
        >
          <Field label="Order number">
            <Input required value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} placeholder="RG-20261205-AB12CD34" className="font-mono" maxLength={40} />
          </Field>
          <Field label="Email address">
            <Input required type="email" autoComplete="email" value={email} onChange={(e) => setEmailInput(e.target.value)} />
          </Field>
          <Button type="submit" className="w-full" disabled={track.isPending}>
            {track.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Check Status
          </Button>
        </form>

        {track.error && (
          <p role="alert" className="mt-4 text-sm font-semibold text-danger">
            {messageOf(track.error) === "Order not found." ? "We couldn’t find an order with that number and email. Please check both and try again." : messageOf(track.error)}
          </p>
        )}

        {track.data && <TrackedOrderView order={track.data} />}
      </Card>
    </div>
  );
}

function TrackedOrderView({ order }: { order: TrackedOrder }) {
  return (
    <div className="mt-6 space-y-5 border-t border-border pt-5 text-sm" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono font-bold">{order.orderNumber}</span>
        <Badge variant={order.status === "Cancelled" || order.status === "Returned" ? "danger" : order.status === "Delivered" ? "success" : "violet"}>
          {order.status}
        </Badge>
      </div>
      <p className="text-xs text-foreground-muted">Placed {fmt(order.createdAt)} · {order.courierMethod} · {formatPhp(order.totalPhp)}</p>

      <ul className="space-y-1.5">
        {order.items.map((i, idx) => (
          <li key={idx} className="flex justify-between gap-3">
            <span className="flex items-center gap-2"><Package className="h-3.5 w-3.5 text-foreground-muted" /> {i.productName} · {i.variantTitle} × {i.quantity}</span>
            <span className="tabular-price">{formatPhp(i.lineTotalPhp)}</span>
          </li>
        ))}
      </ul>

      {order.shipments.map((s, idx) => (
        <div key={idx} className="rounded-input border border-border bg-surface p-3 text-xs">
          <p className="flex items-center gap-2 font-semibold"><Truck className="h-3.5 w-3.5" /> {s.courier}{s.trackingNumber && <> · <span className="font-mono">{s.trackingNumber}</span></>}</p>
          {s.estimatedDelivery && <p className="mt-1 text-foreground-muted">Estimated delivery: {new Date(s.estimatedDelivery).toLocaleDateString("en-PH", { timeZone: "Asia/Manila" })}</p>}
          {s.deliveredAt && <p className="mt-1 text-success">Delivered {fmt(s.deliveredAt)}</p>}
        </div>
      ))}

      <ol className="space-y-2 border-l border-border pl-4">
        {order.history.map((h, idx) => (
          <li key={idx} className="text-xs">
            <span className="font-semibold">{h.toStatus}</span> <span className="text-foreground-muted">· {fmt(h.createdAt)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense>
      <TrackContent />
    </Suspense>
  );
}
