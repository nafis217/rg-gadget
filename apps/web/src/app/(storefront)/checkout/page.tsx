"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { CheckCircle2, ShieldCheck, Upload, AlertTriangle } from "lucide-react";
import { useStore } from "@/components/providers/store-provider";
import { PSGC_REGIONS } from "@/lib/psgc";
import { isValidPhMobile, normalizePhMobile } from "@/lib/phone";
import { formatPhp } from "@/lib/currency";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

const PAYMENT_CHANNELS = [
  { id: "GCash", label: "GCash (via PayMongo / Xendit)" },
  { id: "Maya", label: "Maya Wallet" },
  { id: "QRPh", label: "QR Ph (Instapay / PESONet)" },
  { id: "Card", label: "Credit / Debit Card" },
  { id: "CardInstallment", label: "Card Installment (0% / Bank)" },
  { id: "BillEase", label: "BillEase / Home Credit" },
  { id: "BankTransfer", label: "Bank Transfer (Upload Proof)" },
  { id: "COD", label: "Cash on Delivery (COD)" },
];

export default function CheckoutPage() {
  const { cart, cartSubtotalPhp, clearCart, settings } = useStore();

  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("+63 917 555 0199");
  const [recipient, setRecipient] = useState("");
  const [regionCode, setRegionCode] = useState(PSGC_REGIONS[0].code);
  const [provinceCode, setProvinceCode] = useState(PSGC_REGIONS[0].provinces[0].code);
  const [cityCode, setCityCode] = useState(PSGC_REGIONS[0].provinces[0].cities[0].code);
  const [barangayCode, setBarangayCode] = useState(PSGC_REGIONS[0].provinces[0].cities[0].barangays[0].code);
  const [street, setStreet] = useState("");
  const [landmark, setLandmark] = useState("");
  const [zipCode, setZipCode] = useState(PSGC_REGIONS[0].provinces[0].cities[0].zipCode);

  const [courier, setCourier] = useState("J&T");
  const [gateway, setGateway] = useState("PayMongo");
  const [channel, setChannel] = useState("GCash");
  const [couponInput, setCouponInput] = useState("");
  const [proofFileName, setProofFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [orderSuccess, setOrderSuccess] = useState<{ orderNumber: string; totalPhp: number } | null>(null);

  const region = PSGC_REGIONS.find((r) => r.code === regionCode) || PSGC_REGIONS[0];
  const province = region.provinces.find((p) => p.code === provinceCode) || region.provinces[0];
  const city = province.cities.find((c) => c.code === cityCode) || province.cities[0];

  const discountPhp = couponInput.trim().toUpperCase() === "SULIT500" && cartSubtotalPhp >= 10000 ? 500 : 0;
  const net = Math.max(0, cartSubtotalPhp - discountPhp);
  const shippingFee =
    courier === "StorePickup"
      ? 0
      : courier === "SameDayMetroManila"
      ? 180
      : net >= settings.freeShippingThresholdPhp
      ? 0
      : 120;
  const totalPhp = net + shippingFee;
  const codExceeded = channel === "COD" && totalPhp > settings.codMaxPhp;

  const handlePlaceOrder = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (cart.length === 0) {
      setError("Your cart is empty.");
      return;
    }
    if (!isValidPhMobile(mobile)) {
      setError("Please enter a valid Philippine mobile number (+63 9XX XXX XXXX).");
      return;
    }
    if (codExceeded) {
      setError(`COD is capped at ${formatPhp(settings.codMaxPhp)}. Please choose GCash, Maya, QR Ph, or Card.`);
      return;
    }
    if (courier === "SameDayMetroManila" && region.code !== "130000000") {
      setError("Same-day Lalamove/Grab delivery is available for Metro Manila (NCR) only.");
      return;
    }

    const orderNumber = `RG-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`;
    setOrderSuccess({ orderNumber, totalPhp });
    clearCart();
  };

  if (orderSuccess) {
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
        <h1 className="mt-6 font-heading text-3xl font-bold">Order Confirmed in Orbit!</h1>
        <p className="mt-2 text-sm text-foreground-muted">
          Reference: <span className="font-mono font-bold text-foreground">{orderSuccess.orderNumber}</span>
        </p>
        <p className="tabular-price mt-2 text-2xl font-bold text-[var(--accent)]">
          {formatPhp(orderSuccess.totalPhp)}
        </p>
        <p className="mt-4 text-xs text-foreground-muted">
          Sandbox payment & stock reservation recorded. Use your order number to track your shipment.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/orders/track">
            <Button variant="primary">Track Order</Button>
          </Link>
          <Link href="/shop">
            <Button variant="secondary">Continue Shopping</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-heading text-3xl font-bold">Philippine Guest Checkout</h1>
      <p className="mt-1 text-sm text-foreground-muted">
        Fast checkout with PSGC address lookup, +63 mobile verification, and sandbox PH payments.
      </p>

      <form onSubmit={handlePlaceOrder} className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          {/* Contact */}
          <Card className="p-6">
            <h2 className="font-heading text-lg font-bold">1. Contact Information</h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Email Address</label>
                <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="juan@email.com" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">PH Mobile (+63 9XX XXX XXXX)</label>
                <Input
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  onBlur={() => setMobile(normalizePhMobile(mobile))}
                  placeholder="+63 917 555 0199"
                />
              </div>
            </div>
          </Card>

          {/* PSGC Address */}
          <Card className="p-6">
            <h2 className="font-heading text-lg font-bold">2. Delivery Address (PSGC)</h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">Recipient Full Name</label>
                <Input required value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder="Juan Dela Cruz" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Region</label>
                <select
                  value={region.code}
                  onChange={(e) => {
                    const nextReg = PSGC_REGIONS.find((r) => r.code === e.target.value)!;
                    const nextProv = nextReg.provinces[0];
                    const nextCity = nextProv.cities[0];
                    setRegionCode(nextReg.code);
                    setProvinceCode(nextProv.code);
                    setCityCode(nextCity.code);
                    setBarangayCode(nextCity.barangays[0].code);
                    setZipCode(nextCity.zipCode);
                  }}
                  className="h-11 w-full rounded-input border border-border bg-surface-2 px-3 text-sm"
                >
                  {PSGC_REGIONS.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Province</label>
                <select
                  value={province.code}
                  onChange={(e) => {
                    const nextProv = region.provinces.find((p) => p.code === e.target.value)!;
                    const nextCity = nextProv.cities[0];
                    setProvinceCode(nextProv.code);
                    setCityCode(nextCity.code);
                    setBarangayCode(nextCity.barangays[0].code);
                    setZipCode(nextCity.zipCode);
                  }}
                  className="h-11 w-full rounded-input border border-border bg-surface-2 px-3 text-sm"
                >
                  {region.provinces.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">City / Municipality</label>
                <select
                  value={city.code}
                  onChange={(e) => {
                    const nextCity = province.cities.find((c) => c.code === e.target.value)!;
                    setCityCode(nextCity.code);
                    setBarangayCode(nextCity.barangays[0].code);
                    setZipCode(nextCity.zipCode);
                  }}
                  className="h-11 w-full rounded-input border border-border bg-surface-2 px-3 text-sm"
                >
                  {province.cities.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Barangay</label>
                <select
                  value={barangayCode}
                  onChange={(e) => setBarangayCode(e.target.value)}
                  className="h-11 w-full rounded-input border border-border bg-surface-2 px-3 text-sm"
                >
                  {city.barangays.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">Street / Unit / Building</label>
                <Input required value={street} onChange={(e) => setStreet(e.target.value)} placeholder="123 Orbit Ave, Unit 4B" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Landmark</label>
                <Input value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder="Near Ayala Mall / Gate 2" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">ZIP Code</label>
                <Input required value={zipCode} onChange={(e) => setZipCode(e.target.value)} />
              </div>
            </div>
          </Card>

          {/* Delivery & Payment */}
          <Card className="p-6">
            <h2 className="font-heading text-lg font-bold">3. Courier & Payment (Sandbox)</h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Courier</label>
                <select value={courier} onChange={(e) => setCourier(e.target.value)} className="h-11 w-full rounded-input border border-border bg-surface-2 px-3 text-sm">
                  <option value="J&T">J&T Express</option>
                  <option value="LBC">LBC Express</option>
                  <option value="NinjaVan">Ninja Van</option>
                  <option value="SameDayMetroManila">Same-Day (Lalamove/Grab · NCR ₱180)</option>
                  <option value="StorePickup">Store Pickup (Free)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Gateway Adapter</label>
                <select value={gateway} onChange={(e) => setGateway(e.target.value)} className="h-11 w-full rounded-input border border-border bg-surface-2 px-3 text-sm">
                  <option value="PayMongo">PayMongo (Sandbox)</option>
                  <option value="Xendit">Xendit (Sandbox)</option>
                  <option value="HitPay">HitPay (Sandbox)</option>
                </select>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {PAYMENT_CHANNELS.map((ch) => (
                <label
                  key={ch.id}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-input border p-3 text-xs font-medium ${
                    channel === ch.id ? "orbit-border bg-surface" : "border-border"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentChannel"
                    checked={channel === ch.id}
                    onChange={() => setChannel(ch.id)}
                  />
                  <span>{ch.label}</span>
                </label>
              ))}
            </div>

            {channel === "BankTransfer" && (
              <div className="mt-4 rounded-input border border-border bg-surface p-3 text-xs">
                <p className="font-semibold">Upload Bank Transfer Proof</p>
                <label className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-pill border border-border px-3 py-1.5 hover:border-[var(--accent)]">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{proofFileName || "Choose receipt image"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => setProofFileName(e.target.files?.[0]?.name || null)}
                  />
                </label>
              </div>
            )}

            {codExceeded && (
              <div className="mt-4 flex items-center gap-2 rounded-input bg-danger/10 p-3 text-xs text-danger">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                COD is limited to {formatPhp(settings.codMaxPhp)}. Please select an e-wallet or card.
              </div>
            )}
          </Card>
        </div>

        {/* Summary */}
        <div className="lg:col-span-5">
          <Card orbit className="sticky top-24 p-6">
            <h2 className="font-heading text-lg font-bold">Order Summary</h2>
            <div className="mt-4 space-y-2.5 text-sm">
              {cart.map((item) => (
                <div key={item.variantId} className="flex justify-between">
                  <span className="text-foreground-muted">
                    {item.name} ({item.quantity}×)
                  </span>
                  <span className="tabular-price font-medium">{formatPhp(item.pricePhp * item.quantity)}</span>
                </div>
              ))}
            </div>

            <div className="mt-4 flex gap-2">
              <Input
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="Promo code (try SULIT500)"
              />
            </div>

            <div className="mt-5 space-y-2 border-t border-border pt-4 text-sm">
              <div className="flex justify-between">
                <span className="text-foreground-muted">Subtotal</span>
                <span className="tabular-price">{formatPhp(cartSubtotalPhp)}</span>
              </div>
              {discountPhp > 0 && (
                <div className="flex justify-between text-success">
                  <span>Promo (SULIT500)</span>
                  <span className="tabular-price">-{formatPhp(discountPhp)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-foreground-muted">Shipping ({courier})</span>
                <span className="tabular-price">{shippingFee === 0 ? "FREE" : formatPhp(shippingFee)}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-3 text-base font-bold">
                <span>Total (VAT Inclusive)</span>
                <span className="tabular-price text-xl text-[var(--accent)]">{formatPhp(totalPhp)}</span>
              </div>
            </div>

            {error && <p className="mt-3 text-xs font-semibold text-danger">{error}</p>}

            <Button type="submit" variant="primary" size="lg" className="mt-5 w-full">
              <ShieldCheck className="h-4 w-4" /> Place Order (Sandbox)
            </Button>
          </Card>
        </div>
      </form>
    </div>
  );
}

