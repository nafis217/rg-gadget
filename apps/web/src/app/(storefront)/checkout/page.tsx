"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ShieldCheck, Upload, AlertTriangle, Loader2 } from "lucide-react";
import { useStore } from "@/components/providers/store-provider";
import { PSGC_REGIONS, getLocalCities, getLocalBarangays, getProvinceEta } from "@/lib/psgc";
import { isValidPhMobile, normalizePhMobile } from "@/lib/phone";
import { formatPhp } from "@/lib/currency";
import { apiFetch, messageOf } from "@/lib/api";
import { saveLastOrder } from "@/lib/last-order";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Field } from "@/components/ui/field";
import { Card } from "@/components/ui/card";

const OFFLINE_CHANNELS = ["COD", "BankTransfer"];

const PAYMENT_CHANNELS = [
  { id: "GCash", label: "GCash" },
  { id: "Maya", label: "Maya Wallet" },
  { id: "QRPh", label: "QR Ph (Instapay / PESONet)" },
  { id: "Card", label: "Credit / Debit Card" },
  { id: "CardInstallment", label: "Card Installment (0% / Bank)" },
  { id: "BillEase", label: "BillEase / Home Credit" },
  { id: "BankTransfer", label: "Bank Transfer (Upload Proof)" },
  { id: "COD", label: "Cash on Delivery (COD)" },
];

const NCR_REGION_CODE = "130000000";

interface Quote {
  items: { variantId: string; productName: string; variantTitle: string; quantity: number; unitPricePhp: number; lineTotalPhp: number }[];
  subtotalPhp: number;
  discountPhp: number;
  shippingFeePhp: number;
  taxPhp: number;
  totalPhp: number;
  appliedCouponCode: string | null;
}

interface PlaceOrderResult {
  orderId: string;
  orderNumber: string;
  totalPhp: number;
  status: string;
  paymentStatus: string;
  paymentRedirectUrl: string | null;
}

/** Returns `value` once it has stopped changing for `ms`. */
function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

export default function CheckoutPage() {
  const router = useRouter();
  const { cart, clearCart, settings, catalogStatus } = useStore();

  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [recipient, setRecipient] = useState("");
  const [regionCode, setRegionCode] = useState(PSGC_REGIONS[0].code);
  const [provinceCode, setProvinceCode] = useState(PSGC_REGIONS[0].provinces[0].code);
  const [cityCode, setCityCode] = useState(PSGC_REGIONS[0].provinces[0].cities[0].code);
  const [barangayCode, setBarangayCode] = useState(PSGC_REGIONS[0].provinces[0].cities[0].barangays[0].code);
  const [manualCity, setManualCity] = useState("");
  const [manualBarangay, setManualBarangay] = useState("");
  const [street, setStreet] = useState("");
  const [landmark, setLandmark] = useState("");
  const [zipCode, setZipCode] = useState(PSGC_REGIONS[0].provinces[0].cities[0].zipCode);

  const [courier, setCourier] = useState("J&T");
  const [gateway, setGateway] = useState("PayMongo");
  const [channelChoice, setChannel] = useState<string | null>(null);
  const channels = settings.onlinePaymentsEnabled ? PAYMENT_CHANNELS : PAYMENT_CHANNELS.filter((c) => OFFLINE_CHANNELS.includes(c.id));
  // Default to the first offered method; fall back if the chosen one is no longer offered.
  const channel = channelChoice && channels.some((c) => c.id === channelChoice) ? channelChoice : channels[0].id;
  const [couponInput, setCouponInput] = useState("");
  const [proof, setProof] = useState<{ name: string; url: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);

  const region = PSGC_REGIONS.find((r) => r.code === regionCode) || PSGC_REGIONS[0];
  const province = region.provinces.find((p) => p.code === provinceCode) || region.provinces[0];

  const cities = useMemo(
    () => getLocalCities(region.code, province.code, province.name),
    [region.code, province.code, province.name]
  );
  const city = cities.find((c) => c.code === cityCode) || cities[0];

  const barangays = useMemo(
    () => getLocalBarangays(region.code, province.code, city?.name ?? "", city?.barangays ?? []),
    [region.code, province.code, city]
  );
  const barangay = barangays.find((b) => b.code === barangayCode) || barangays[0];

  const items = useMemo(() => cart.map((c) => ({ variantId: c.variantId, quantity: c.quantity })), [cart]);
  const coupon = useDebounced(couponInput.trim().toUpperCase(), 500);

  const buildRequest = (forQuote: boolean) => ({
    // The quote endpoint only prices the cart; required contact fields get placeholders until filled in.
    customerEmail: email || (forQuote ? "quote@example.com" : email),
    customerMobile: mobile || (forQuote ? "+639170000000" : mobile),
    shippingAddress: {
      recipientName: recipient || (forQuote ? "-" : recipient),
      mobileNumber: normalizePhMobile(mobile) || (forQuote ? "+639170000000" : mobile),
      regionCode: region.code,
      regionName: region.name,
      provinceCode: province.code,
      provinceName: province.name,
      cityMunCode: city?.code ?? "MANUAL",
      cityMunName: city?.name ?? (manualCity.trim() || (forQuote ? "-" : "")),
      barangayCode: barangay?.code ?? "MANUAL",
      barangayName: barangay?.name ?? (manualBarangay.trim() || (forQuote ? "-" : "")),
      streetAddress: street || (forQuote ? "-" : street),
      landmark: landmark || null,
      zipCode: zipCode || (forQuote ? "-" : zipCode),
    },
    courierMethod: courier,
    pickupLocationId: null,
    paymentGateway: gateway,
    paymentChannel: channel,
    couponCode: coupon || null,
    items,
    bankProofUrl: channel === "BankTransfer" ? proof?.url ?? null : null,
  });

  // Authoritative totals come from the API (live prices, flash sales, coupons, shipping rules).
  const quote = useQuery({
    queryKey: ["checkout-quote", items, courier, region.code, coupon],
    queryFn: () => apiFetch<Quote>("/checkout/quote", { body: buildRequest(true) }),
    enabled: items.length > 0,
    placeholderData: (prev) => prev,
  });

  const totalPhp = quote.data?.totalPhp;
  const codExceeded = channel === "COD" && totalPhp !== undefined && totalPhp > settings.codMaxPhp;
  const couponRejected = !!coupon && quote.data && !quote.isFetching && quote.data.appliedCouponCode == null;

  const uploadProof = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (file.size > 5 * 1024 * 1024) {
      setError("Proof of payment must be 5 MB or smaller.");
      return;
    }
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await apiFetch<{ url: string }>("/uploads/bank-proof", { body: form });
      setProof({ name: file.name, url: res.url });
    } catch (err) {
      setProof(null);
      setError(messageOf(err));
    } finally {
      setUploading(false);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (cart.length === 0) return setError("Your cart is empty.");
    if (!isValidPhMobile(mobile)) return setError("Please enter a valid Philippine mobile number (+63 9XX XXX XXXX).");
    if (codExceeded) return setError(`COD is capped at ${formatPhp(settings.codMaxPhp)}. Please choose GCash, Maya, QR Ph, or Card.`);
    if (courier === "SameDayMetroManila" && region.code !== NCR_REGION_CODE)
      return setError("Same-day Lalamove/Grab delivery is available for Metro Manila (NCR) only.");
    if (channel === "BankTransfer" && !proof) return setError("Please upload your bank transfer receipt first.");

    setPlacing(true);
    try {
      const res = await apiFetch<PlaceOrderResult>("/checkout/place-order", { body: buildRequest(false) });
      saveLastOrder({ orderNumber: res.orderNumber, email: email.trim(), totalPhp: res.totalPhp, paymentStatus: res.paymentStatus, channel });
      clearCart();
      // Online channels go to the gateway's hosted page (the sandbox returns straight to /checkout/success).
      const redirect = res.paymentRedirectUrl;
      if (redirect && /^https:\/\//i.test(redirect)) window.location.assign(redirect);
      else if (redirect?.startsWith("/")) router.push(redirect);
      else router.push(`/checkout/success?order=${encodeURIComponent(res.orderNumber)}`);
    } catch (err) {
      setError(messageOf(err));
      quote.refetch();
      setPlacing(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-heading text-2xl font-bold">Your cart is empty</h1>
        <p className="mt-2 text-sm text-foreground-muted">
          {catalogStatus === "loading" ? "Loading your cart…" : "Add a gadget to your cart to check out."}
        </p>
        <Link href="/shop" className="mt-6 inline-block">
          <Button>Browse the Shop</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-heading text-3xl font-bold">Checkout</h1>
      <p className="mt-1 text-sm text-foreground-muted">Guest checkout. Prices, promos and shipping are confirmed by our server before you pay.</p>

      <form onSubmit={handlePlaceOrder} className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <Card className="p-6">
            <h2 className="font-heading text-lg font-bold">1. Contact Information</h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Email address">
                <Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="juan@email.com" />
              </Field>
              <Field label="PH mobile (+63 9XX XXX XXXX)">
                <Input
                  required
                  type="tel"
                  autoComplete="tel"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  onBlur={() => mobile && setMobile(normalizePhMobile(mobile))}
                  placeholder="0917 555 0199"
                />
              </Field>
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-heading text-lg font-bold">2. Delivery Address (All Philippines)</h2>
              <span className="text-xs font-medium text-[var(--accent)]">
                ETA to {province.name}: {getProvinceEta(province.name)}
              </span>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Recipient full name" className="sm:col-span-2">
                <Input required autoComplete="name" maxLength={120} value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder="Juan Dela Cruz" />
              </Field>
              <Field label="Region">
                <Select
                  value={region.code}
                  onChange={(e) => {
                    const nextReg = PSGC_REGIONS.find((r) => r.code === e.target.value)!;
                    const nextProv = nextReg.provinces[0];
                    setRegionCode(nextReg.code);
                    setProvinceCode(nextProv.code);
                    setCityCode(nextProv.cities[0]?.code ?? "");
                    setBarangayCode(nextProv.cities[0]?.barangays[0]?.code ?? "");
                    setZipCode(nextProv.cities[0]?.zipCode ?? "");
                  }}
                >
                  {PSGC_REGIONS.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}
                </Select>
              </Field>
              <Field label="Province">
                <Select
                  value={province.code}
                  onChange={(e) => {
                    const nextProv = region.provinces.find((p) => p.code === e.target.value)!;
                    setProvinceCode(nextProv.code);
                    setCityCode(nextProv.cities[0]?.code ?? "");
                    setBarangayCode(nextProv.cities[0]?.barangays[0]?.code ?? "");
                    setZipCode(nextProv.cities[0]?.zipCode ?? "");
                  }}
                >
                  {region.provinces.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
                </Select>
              </Field>
              <Field label="City / Municipality">
                {cities.length > 0 ? (
                  <Select
                    value={city?.code ?? ""}
                    onChange={(e) => {
                      const nextCity = cities.find((c) => c.code === e.target.value);
                      if (nextCity) {
                        setCityCode(nextCity.code);
                        setBarangayCode(nextCity.barangays[0]?.code ?? "");
                        if (nextCity.zipCode) setZipCode(nextCity.zipCode);
                      }
                    }}
                  >
                    {cities.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                  </Select>
                ) : (
                  <Input
                    required
                    value={manualCity}
                    onChange={(e) => setManualCity(e.target.value)}
                    placeholder="Enter City / Municipality"
                  />
                )}
              </Field>
              <Field label="Barangay">
                {barangays.length > 0 ? (
                  <Select value={barangay?.code ?? ""} onChange={(e) => setBarangayCode(e.target.value)}>
                    {barangays.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}
                  </Select>
                ) : (
                  <Input
                    required
                    value={manualBarangay}
                    onChange={(e) => setManualBarangay(e.target.value)}
                    placeholder="Enter Barangay"
                  />
                )}
              </Field>
              <Field label="Street / Unit / Building" className="sm:col-span-2">
                <Input required autoComplete="street-address" maxLength={300} value={street} onChange={(e) => setStreet(e.target.value)} placeholder="123 Rizal St, Unit 4B" />
              </Field>
              <Field label="Landmark (optional)">
                <Input maxLength={200} value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder="Near Ayala Mall / Gate 2" />
              </Field>
              <Field label="ZIP code">
                <Input required inputMode="numeric" autoComplete="postal-code" pattern="[0-9]{4}" maxLength={4} value={zipCode} onChange={(e) => setZipCode(e.target.value)} />
              </Field>
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="font-heading text-lg font-bold">3. Courier & Payment</h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Courier">
                <Select value={courier} onChange={(e) => setCourier(e.target.value)}>
                  <option value="J&T">J&T Express</option>
                  <option value="LBC">LBC Express</option>
                  <option value="NinjaVan">Ninja Van</option>
                  <option value="SameDayMetroManila">Same-Day (Lalamove/Grab · NCR only)</option>
                  <option value="StorePickup">Store Pickup (Free)</option>
                </Select>
              </Field>
              {settings.onlinePaymentsEnabled && <Field label="Payment provider">
                <Select value={gateway} onChange={(e) => setGateway(e.target.value)} disabled={channel === "COD" || channel === "BankTransfer"}>
                  <option value="PayMongo">PayMongo</option>
                  <option value="Xendit">Xendit</option>
                  <option value="HitPay">HitPay</option>
                </Select>
              </Field>}
            </div>

            <fieldset className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <legend className="sr-only">Payment method</legend>
              {channels.map((ch) => (
                <label
                  key={ch.id}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-input border p-3 text-xs font-medium ${channel === ch.id ? "orbit-border bg-surface" : "border-border"}`}
                >
                  <input type="radio" name="paymentChannel" checked={channel === ch.id} onChange={() => setChannel(ch.id)} />
                  <span>{ch.label}</span>
                </label>
              ))}
            </fieldset>

            {channel === "BankTransfer" && (
              <div className="mt-4 rounded-input border border-border bg-surface p-3 text-xs">
                {settings.bankTransferInstructions && (
                  <div className="mb-3 whitespace-pre-line rounded-input bg-surface-2 p-3 font-medium">
                    {`Pay ${totalPhp !== undefined ? formatPhp(totalPhp) : "your order total"} to:\n${settings.bankTransferInstructions}`}
                  </div>
                )}
                <p className="font-semibold">Upload your bank transfer receipt</p>
                <p className="mt-1 text-foreground-muted">JPG, PNG, WebP or PDF, up to 5 MB. Our team verifies it before packing your order.</p>
                <label className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-pill border border-border px-3 py-1.5 hover:border-[var(--accent)]">
                  {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                  <span>{uploading ? "Uploading…" : proof ? `Uploaded: ${proof.name}` : "Choose receipt"}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    className="sr-only"
                    disabled={uploading}
                    onChange={(e) => uploadProof(e.target.files?.[0])}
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

        <div className="lg:col-span-5">
          <Card orbit className="sticky top-24 p-6">
            <h2 className="font-heading text-lg font-bold">Order Summary</h2>
            <div className="mt-4 space-y-2.5 text-sm">
              {(quote.data?.items ?? []).length > 0
                ? quote.data!.items.map((item) => (
                  <div key={item.variantId} className="flex justify-between gap-3">
                    <span className="text-foreground-muted">{item.productName} · {item.variantTitle} ({item.quantity}×)</span>
                    <span className="tabular-price font-medium">{formatPhp(item.lineTotalPhp)}</span>
                  </div>
                ))
                : cart.map((item) => (
                  <div key={item.variantId} className="flex justify-between gap-3">
                    <span className="text-foreground-muted">{item.name} ({item.quantity}×)</span>
                    <span className="tabular-price font-medium">{formatPhp(item.pricePhp * item.quantity)}</span>
                  </div>
                ))}
            </div>

            <Field label="Promo code" className="mt-4">
              <Input value={couponInput} onChange={(e) => setCouponInput(e.target.value)} placeholder="Enter code" className="font-mono uppercase" maxLength={32} />
            </Field>
            {couponRejected && <p className="mt-1 text-xs text-danger">This code isn’t valid for your cart (expired, used up, or below the minimum spend).</p>}

            <div className="mt-5 space-y-2 border-t border-border pt-4 text-sm" aria-live="polite">
              {quote.error ? (
                <p role="alert" className="text-xs font-semibold text-danger">{messageOf(quote.error)}</p>
              ) : !quote.data ? (
                <p className="flex items-center gap-2 text-xs text-foreground-muted"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Calculating totals…</p>
              ) : (
                <>
                  <Row label="Subtotal" value={formatPhp(quote.data.subtotalPhp)} />
                  {quote.data.discountPhp > 0 && (
                    <Row label={`Promo (${quote.data.appliedCouponCode})`} value={`-${formatPhp(quote.data.discountPhp)}`} className="text-success" />
                  )}
                  <Row label="Shipping" value={quote.data.shippingFeePhp === 0 ? "FREE" : formatPhp(quote.data.shippingFeePhp)} />
                  <div className="flex justify-between border-t border-border pt-3 text-base font-bold">
                    <span>Total</span>
                    <span className="tabular-price text-xl text-[var(--accent)]">{formatPhp(quote.data.totalPhp)}</span>
                  </div>
                  <p className="text-right text-[11px] text-foreground-muted">Includes VAT of {formatPhp(quote.data.taxPhp)}</p>
                </>
              )}
            </div>

            {error && <p role="alert" className="mt-3 text-xs font-semibold text-danger">{error}</p>}

            <Button type="submit" variant="primary" size="lg" className="mt-5 w-full" disabled={placing || uploading || !quote.data || quote.isFetching}>
              {placing ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              {placing ? "Placing order…" : totalPhp !== undefined ? `Place Order · ${formatPhp(totalPhp)}` : "Place Order"}
            </Button>
            <p className="mt-2 text-center text-[11px] text-foreground-muted">
              By placing your order you agree to our <Link href="/terms" className="underline">Terms</Link> and{" "}
              <Link href="/privacy" className="underline">Privacy Notice</Link>.
            </p>
          </Card>
        </div>
      </form>
    </div>
  );
}

function Row({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className={`flex justify-between ${className ?? ""}`}>
      <span className={className ? undefined : "text-foreground-muted"}>{label}</span>
      <span className="tabular-price">{value}</span>
    </div>
  );
}
