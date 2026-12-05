"use client";

import React, { Suspense, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, ExternalLink, Search, Truck, X } from "lucide-react";
import { API_BASE_URL, apiFetch } from "@/lib/api";
import { ORDER_STATUSES, formatDateTime, type OrderDetail, type OrderList } from "@/lib/admin-api";
import { formatPhp } from "@/lib/currency";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Field } from "@/components/ui/field";
import { PageHeader, QueryState, STATUS_BADGE, useAdminMutation } from "@/components/admin/admin-kit";

const PAGE_SIZE = 20;
const API_ORIGIN = new URL(API_BASE_URL).origin;

/** Proof links from the API are API-relative paths (staff-only), or https URLs the customer supplied. */
const proofHref = (url: string) => (url.startsWith("/") ? `${API_ORIGIN}${url}` : url);

function OrdersContent() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const openId = params.get("open");
  const [status, setStatus] = useState("All");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const orders = useQuery({
    queryKey: ["admin", "orders", status, search, page],
    queryFn: () =>
      apiFetch<OrderList>(
        `/admin/orders?status=${encodeURIComponent(status)}&q=${encodeURIComponent(search)}&page=${page}&pageSize=${PAGE_SIZE}`
      ),
    placeholderData: (prev) => prev,
  });

  const open = (id: string | null) => router.replace(id ? `${pathname}?open=${id}` : pathname, { scroll: false });

  return (
    <div className="space-y-6">
      <PageHeader title="Orders Pipeline" description="Real orders from checkout. Click an order to verify payment, ship it, or change its status." />

      <div className="flex flex-wrap gap-2">
        {["All", ...ORDER_STATUSES].map((st) => (
          <Button key={st} size="sm" variant={status === st ? "primary" : "secondary"} onClick={() => { setStatus(st); setPage(1); }}>
            {st}
          </Button>
        ))}
      </div>
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted" />
        <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Order number or email" className="pl-9" aria-label="Search orders" />
      </div>

      <div className={`grid grid-cols-1 gap-5 ${openId ? "xl:grid-cols-[1fr_1.1fr]" : ""}`}>
        <Card className="overflow-x-auto p-5">
          <QueryState query={orders}>
            {(data) =>
              data.items.length === 0 ? (
                <p className="text-sm text-foreground-muted">No orders {status !== "All" ? `with status ${status}` : "yet"}.</p>
              ) : (
                <>
                  <table className="w-full min-w-[620px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-border text-xs text-foreground-muted">
                        <th className="pb-3">Order</th>
                        <th className="pb-3">Customer</th>
                        <th className="pb-3">Payment</th>
                        <th className="pb-3">Total</th>
                        <th className="pb-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {data.items.map((o) => (
                        <tr
                          key={o.id}
                          onClick={() => open(o.id)}
                          className={`cursor-pointer hover:bg-surface ${openId === o.id ? "bg-surface" : ""}`}
                        >
                          <td className="py-3">
                            <button type="button" className="font-mono text-xs font-semibold hover:underline" onClick={() => open(o.id)}>
                              {o.orderNumber}
                            </button>
                            <div className="text-[11px] text-foreground-muted">{formatDateTime(o.createdAt)} · {o.itemCount} item(s)</div>
                          </td>
                          <td className="py-3 text-xs">
                            <div>{o.customerEmail}</div>
                            <div className="text-foreground-muted">{o.customerMobile}</div>
                          </td>
                          <td className="py-3 text-xs">
                            {o.payment ? (
                              <>
                                <div>{o.payment.channel}</div>
                                <Badge variant={STATUS_BADGE[o.payment.status] ?? "default"} className="mt-1">{o.payment.status}</Badge>
                              </>
                            ) : "—"}
                          </td>
                          <td className="tabular-price py-3 text-xs font-semibold">{formatPhp(o.totalPhp)}</td>
                          <td className="py-3"><Badge variant={STATUS_BADGE[o.status] ?? "default"}>{o.status}</Badge></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="mt-4 flex items-center justify-between text-xs text-foreground-muted">
                    <span>{data.total} order(s)</span>
                    <div className="flex gap-2">
                      <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                      <Button size="sm" variant="secondary" disabled={page * PAGE_SIZE >= data.total} onClick={() => setPage((p) => p + 1)}>Next</Button>
                    </div>
                  </div>
                </>
              )
            }
          </QueryState>
        </Card>

        {openId && <OrderPanel id={openId} onClose={() => open(null)} />}
      </div>
    </div>
  );
}

function OrderPanel({ id, onClose }: { id: string; onClose: () => void }) {
  const detail = useQuery({ queryKey: ["admin", "order", id], queryFn: () => apiFetch<OrderDetail>(`/admin/orders/${id}`) });

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between">
        <h2 className="font-heading text-base font-bold">Order details</h2>
        <button type="button" onClick={onClose} className="rounded-pill p-1 hover:bg-surface" aria-label="Close order details">
          <X className="h-4 w-4" />
        </button>
      </div>
      <QueryState query={detail}>{(order) => <OrderDetailView key={order.id + order.status} order={order} />}</QueryState>
    </Card>
  );
}

function OrderDetailView({ order }: { order: OrderDetail }) {
  const invalidate = [["admin", "orders"], ["admin", "order", order.id], ["admin", "dashboard"], ["admin", "inventory"]];
  const [nextStatus, setNextStatus] = useState(order.status);
  const [note, setNote] = useState("");
  const [courier, setCourier] = useState(order.courierMethod === "StorePickup" ? "Store Pickup" : order.courierMethod);
  const [tracking, setTracking] = useState("");
  const [eta, setEta] = useState("");

  const changeStatus = useAdminMutation(
    () => apiFetch(`/admin/orders/${order.id}/status`, { method: "PATCH", body: { status: nextStatus, note: note || null } }),
    { invalidate, success: "Status updated." }
  );
  const ship = useAdminMutation(
    () => apiFetch(`/admin/orders/${order.id}/shipments`, { body: { courier, trackingNumber: tracking, estimatedDelivery: eta || null } }),
    { invalidate, success: "Tracking number saved and order marked Shipped." }
  );
  const verify = useAdminMutation(
    (paymentId: string) => apiFetch(`/admin/orders/${order.id}/payments/${paymentId}/verify`, { method: "POST" }),
    { invalidate, success: "Payment confirmed. Stock committed." }
  );
  const a = order.shippingAddress;
  const closed = order.status === "Cancelled" || order.status === "Returned";

  return (
    <div className="mt-3 space-y-5 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono font-bold">{order.orderNumber}</span>
        <Badge variant={STATUS_BADGE[order.status] ?? "default"}>{order.status}</Badge>
        <span className="text-xs text-foreground-muted">{formatDateTime(order.createdAt)}</span>
      </div>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-input border border-border p-3 text-xs">
          <div className="font-semibold">Customer</div>
          <div>{order.customerEmail}</div>
          <div>{order.customerMobile}</div>
        </div>
        <div className="rounded-input border border-border p-3 text-xs">
          <div className="font-semibold">Deliver to ({order.courierMethod})</div>
          {a ? (
            <>
              <div>{a.recipientName} · {a.mobileNumber}</div>
              <div>{a.streetAddress}, {a.barangayName}</div>
              <div>{a.cityMunName}, {a.provinceName} {a.zipCode}</div>
              {a.landmark && <div className="text-foreground-muted">Landmark: {a.landmark}</div>}
            </>
          ) : <div className="text-foreground-muted">No address on file.</div>}
        </div>
      </section>

      <section>
        <div className="divide-y divide-border rounded-input border border-border">
          {order.items.map((i) => (
            <div key={i.sku} className="flex justify-between gap-3 px-3 py-2 text-xs">
              <span>{i.productName} · {i.variantTitle} <span className="font-mono text-foreground-muted">({i.sku})</span> × {i.quantity}</span>
              <span className="tabular-price font-semibold">{formatPhp(i.lineTotalPhp)}</span>
            </div>
          ))}
          <div className="space-y-1 px-3 py-2 text-xs">
            <div className="flex justify-between"><span>Subtotal</span><span className="tabular-price">{formatPhp(order.subtotalPhp)}</span></div>
            {order.discountPhp > 0 && <div className="flex justify-between text-success"><span>Discount {order.couponCode && `(${order.couponCode})`}</span><span className="tabular-price">−{formatPhp(order.discountPhp)}</span></div>}
            <div className="flex justify-between"><span>Shipping</span><span className="tabular-price">{formatPhp(order.shippingFeePhp)}</span></div>
            <div className="flex justify-between font-bold"><span>Total (VAT {formatPhp(order.taxPhp)} incl.)</span><span className="tabular-price">{formatPhp(order.totalPhp)}</span></div>
          </div>
        </div>
      </section>

      <section>
        <h3 className="mb-2 font-heading text-sm font-bold">Payments</h3>
        {order.payments.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-input border border-border p-3 text-xs">
            <div>
              <div className="font-semibold">{p.channel} via {p.gateway}</div>
              <div className="tabular-price">{formatPhp(p.amountPhp)} {p.paidAt && `· paid ${formatDateTime(p.paidAt)}`}</div>
              {p.proofUrl && (
                <a href={proofHref(p.proofUrl)} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline">
                  View transfer receipt <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={STATUS_BADGE[p.status] ?? "default"}>{p.status}</Badge>
              {p.status !== "Paid" && !closed && (
                <Button size="sm" variant="success" disabled={verify.isPending} onClick={() => verify.mutate(p.id)}>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Mark Paid
                </Button>
              )}
            </div>
          </div>
        ))}
        <div className="mt-1">{verify.notice}</div>
      </section>

      {!closed && (
        <section>
          <h3 className="mb-2 font-heading text-sm font-bold">Ship</h3>
          {order.shipments.map((s) => (
            <div key={s.id} className="mb-2 text-xs">
              <Truck className="mr-1 inline h-3.5 w-3.5" /> {s.courier}: <span className="font-mono font-semibold">{s.trackingNumber}</span>
              {s.estimatedDelivery && ` · ETA ${s.estimatedDelivery}`}
            </div>
          ))}
          <form
            className="grid grid-cols-1 gap-2 sm:grid-cols-3"
            onSubmit={(e) => {
              e.preventDefault();
              ship.mutate(undefined, { onSuccess: () => setTracking("") });
            }}
          >
            <Input value={courier} onChange={(e) => setCourier(e.target.value)} placeholder="Courier" required maxLength={60} aria-label="Courier" />
            <Input value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="Tracking number" required maxLength={80} aria-label="Tracking number" />
            <Input value={eta} onChange={(e) => setEta(e.target.value)} placeholder="ETA (optional)" maxLength={80} aria-label="Estimated delivery" />
            <Button type="submit" size="sm" disabled={ship.isPending} className="sm:col-span-3 sm:justify-self-start">
              <Truck className="h-3.5 w-3.5" /> Save Tracking
            </Button>
          </form>
          <div className="mt-1">{ship.notice}</div>
        </section>
      )}

      <section>
        <h3 className="mb-2 font-heading text-sm font-bold">Change status</h3>
        <form
          className="grid grid-cols-1 gap-2 sm:grid-cols-[160px_1fr_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            changeStatus.mutate(undefined, { onSuccess: () => setNote("") });
          }}
        >
          <Field label="Status">
            <Select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)} className="h-9 text-xs">
              {ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}
            </Select>
          </Field>
          <Field label="Note (optional, internal)">
            <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} className="h-9" />
          </Field>
          <Button type="submit" size="sm" className="self-end" disabled={changeStatus.isPending || nextStatus === order.status}>Update</Button>
        </form>
        {nextStatus === "Cancelled" && order.status !== "Cancelled" && (
          <p className="mt-1 text-[11px] text-foreground-muted">Cancelling releases any stock still reserved for this order.</p>
        )}
        <div className="mt-1">{changeStatus.notice}</div>
      </section>

      <section>
        <h3 className="mb-2 font-heading text-sm font-bold">History</h3>
        <ol className="space-y-1.5 text-xs">
          {order.history.map((h, i) => (
            <li key={i} className="flex gap-2">
              <span className="w-36 shrink-0 text-foreground-muted">{formatDateTime(h.createdAt)}</span>
              <span>
                <span className="font-semibold">{h.fromStatus ? `${h.fromStatus} → ` : ""}{h.toStatus}</span>
                {h.note && <span className="text-foreground-muted"> — {h.note}</span>}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export default function AdminOrdersPage() {
  return (
    <Suspense>
      <OrdersContent />
    </Suspense>
  );
}
