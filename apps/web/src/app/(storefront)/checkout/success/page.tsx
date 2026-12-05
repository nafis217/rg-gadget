"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { CheckCircle2, Clock } from "lucide-react";
import { useLastOrder } from "@/lib/last-order";
import { formatPhp } from "@/lib/currency";
import { Button } from "@/components/ui/button";

const NEXT_STEP: Record<string, string> = {
  COD: "Please prepare the exact amount. Our courier collects payment on delivery.",
  BankTransfer: "We’ve received your receipt. Our team will verify the transfer (usually within 1 business day) before packing your order.",
};

function SuccessContent() {
  const params = useSearchParams();
  const last = useLastOrder();
  const orderNumber = params.get("order") ?? last?.orderNumber ?? null;
  const sandbox = params.get("sandbox") === "1";
  const order = last && last.orderNumber === orderNumber ? last : null;

  if (!orderNumber) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-heading text-2xl font-bold">No recent order found</h1>
        <p className="mt-2 text-sm text-foreground-muted">If you placed an order, check your email or track it with your order number.</p>
        <Link href="/orders/track" className="mt-6 inline-block"><Button>Track an Order</Button></Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <motion.div
        initial={{ scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto flex h-28 w-28 items-center justify-center rounded-full orbit-border bg-surface-2 shadow-orbit"
      >
        <CheckCircle2 className="h-12 w-12 text-success" />
      </motion.div>
      <h1 className="mt-6 font-heading text-3xl font-bold">Salamat! Order received.</h1>
      <p className="mt-2 text-sm text-foreground-muted">
        Order number: <span className="font-mono font-bold text-foreground">{orderNumber}</span>
      </p>
      {order && <p className="tabular-price mt-2 text-2xl font-bold text-[var(--accent)]">{formatPhp(order.totalPhp)}</p>}

      <div className="mx-auto mt-5 flex max-w-md items-start gap-2 rounded-input border border-border bg-surface p-3 text-left text-xs">
        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
        <span>
          {order && NEXT_STEP[order.channel]
            ? NEXT_STEP[order.channel]
            : sandbox
            ? "Sandbox payment session created. In test mode the order stays “Pending” until the payment provider’s webhook confirms it."
            : "We’ll email you as soon as your payment is confirmed and your order ships."}
        </span>
      </div>

      <p className="mt-4 text-xs text-foreground-muted">Keep your order number. You’ll need it with your email to track your delivery.</p>
      <div className="mt-8 flex justify-center gap-3">
        <Link href={`/orders/track?order=${encodeURIComponent(orderNumber)}`}><Button variant="primary">Track Order</Button></Link>
        <Link href="/shop"><Button variant="secondary">Continue Shopping</Button></Link>
      </div>
    </div>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense>
      <SuccessContent />
    </Suspense>
  );
}
