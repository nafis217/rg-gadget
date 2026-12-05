import { Hono } from "hono";
import type { AppEnv } from "../types";
import { requireRoles } from "../auth";
import { CheckoutError, priceCart, storefrontProducts } from "../catalog";
import { newOrderNumber } from "../orders";
import {
  NCR_REGION_CODE, SETTING, all, bad, first, getSettings, isEmail, isOptText, isText, isValidPhMobile, normalizePhMobile,
  nowIso, onlinePaymentsEnabled, readBody, round2, run, settingBool, settingNum, settingText, stmt, str, uuid,
} from "../util";

export const publicRoutes = new Hono<AppEnv>();

// ---------- Catalogue ----------

publicRoutes.get("/catalog/products", async (c) => c.json(await storefrontProducts(c.env.DB)));

publicRoutes.get("/catalog/spin-wheel/prizes", async (c) => {
  if (!settingBool(await getSettings(c.env.DB), SETTING.SpinWheelEnabled)) return c.json([]);
  return c.json(await all(c.env.DB, "SELECT label, odds_display AS oddsDisplay, terms FROM spin_prizes WHERE is_active = 1"));
});

publicRoutes.post("/catalog/spin-wheel/draw", async (c) => {
  const db = c.env.DB;
  if (!settingBool(await getSettings(db), SETTING.SpinWheelEnabled)) return bad(c, "Spin wheel is not active.");
  const sessionKey = c.req.header("X-Session-Key")?.trim() || uuid();
  if (sessionKey.length > 64) return bad(c, "Invalid session key.");

  type Prize = { id: string; label: string; couponCode: string | null; oddsDisplay: string; terms: string | null; weight: number };
  const cols = "p.id, p.label, p.coupon_code AS couponCode, p.odds_display AS oddsDisplay, p.terms, p.weight";
  // One draw per session: re-spinning returns the original prize, so coupons can't be farmed.
  const previous = await first<Prize>(db, `SELECT ${cols} FROM spin_logs l JOIN spin_prizes p ON p.id = l.prize_id WHERE l.session_key = ?`, sessionKey);
  const view = (p: Prize) => ({ label: p.label, couponCode: p.couponCode, oddsDisplay: p.oddsDisplay, terms: p.terms });
  if (previous) return c.json(view(previous));

  const prizes = await all<Prize>(db, `SELECT ${cols} FROM spin_prizes p WHERE p.is_active = 1 AND p.weight > 0`);
  if (prizes.length === 0) return bad(c, "Spin wheel is not active.");
  const total = prizes.reduce((s, p) => s + p.weight, 0);
  let roll = crypto.getRandomValues(new Uint32Array(1))[0] % total;
  const chosen = prizes.find((p) => (roll -= p.weight) < 0) ?? prizes[prizes.length - 1];
  await run(db, "INSERT OR IGNORE INTO spin_logs (session_key, prize_id, created_at) VALUES (?,?,?)", sessionKey, chosen.id, nowIso());
  return c.json(view(chosen));
});

publicRoutes.post("/catalog/back-in-stock", async (c) => {
  const b = await readBody(c);
  const email = str(b.email)?.trim() ?? "";
  if (!isEmail(email)) return bad(c, "A valid email address is required.");
  const variant = await first(c.env.DB, "SELECT id FROM variants WHERE id = ? AND is_active = 1", str(b.variantId));
  if (!variant) return bad(c, "Unknown product variant.");
  const exists = await first(c.env.DB, "SELECT 1 FROM back_in_stock WHERE variant_id = ? AND email = ? AND notified_at IS NULL", str(b.variantId), email);
  if (!exists)
    await run(c.env.DB, "INSERT INTO back_in_stock (id, variant_id, email, created_at) VALUES (?,?,?,?)", uuid(), str(b.variantId), email, nowIso());
  return c.json({ message: "We'll email you when it's ready to ship." });
});

// ---------- Storefront configuration ----------

publicRoutes.get("/storefront/config", async (c) => {
  const db = c.env.DB;
  const [s, sections, announcements, theme] = await Promise.all([
    getSettings(db),
    all<{ key: string; title: string; visible: number }>(db, "SELECT key, title, visible FROM sections ORDER BY sort_order"),
    all<{ text: string }>(db, "SELECT text FROM announcements WHERE is_active = 1 ORDER BY sort_order"),
    first<{ preset_key: string | null; violet: string; intensity: string }>(
      db, "SELECT preset_key, violet, intensity FROM themes WHERE status = 'Published' ORDER BY version DESC LIMIT 1"
    ),
  ]);
  return c.json({
    business: {
      legalName: settingText(s, SETTING.LegalName),
      dtiNumber: settingText(s, SETTING.DtiNumber),
      storeAddress: settingText(s, SETTING.StoreAddress),
      phone: settingText(s, SETTING.Phone),
      email: settingText(s, SETTING.Email),
      warrantyTerms: settingText(s, SETTING.WarrantyTerms),
    },
    codMaxPhp: settingNum(s, SETTING.CodMaxPhp, 25000),
    freeShippingThresholdPhp: settingNum(s, SETTING.FreeShippingThresholdPhp, 5000),
    spinWheelEnabled: settingBool(s, SETTING.SpinWheelEnabled),
    recentOrderToastEnabled: settingBool(s, SETTING.RecentOrderToastEnabled),
    onlinePaymentsEnabled: onlinePaymentsEnabled(c),
    bankTransferInstructions: settingText(s, SETTING.BankTransferInstructions),
    sections: sections.map((x) => ({ key: x.key, title: x.title, visible: !!x.visible })),
    announcements: announcements.map((a) => a.text),
    theme: theme ? { presetKey: theme.preset_key, violet: theme.violet, animationIntensity: theme.intensity } : null,
  });
});

/** Anonymised recent paid orders (product + city, hour-rounded) for the social-proof toast. */
publicRoutes.get("/storefront/recent-orders", async (c) => {
  const db = c.env.DB;
  if (!settingBool(await getSettings(db), SETTING.RecentOrderToastEnabled)) return c.json([]);
  const since = new Date(Date.now() - 48 * 3_600_000).toISOString();
  const rows = await all<{ address: string; created_at: string; product: string | null }>(
    db,
    `SELECT o.address, o.created_at, (SELECT product_name FROM order_items i WHERE i.order_id = o.id LIMIT 1) AS product
     FROM orders o WHERE o.created_at >= ? AND o.status IN ('Paid','Packing','Shipped','Delivered') ORDER BY o.created_at DESC LIMIT 5`,
    since
  );
  return c.json(
    rows
      .filter((r) => r.product)
      .map((r) => {
        let city: string | null = null;
        try {
          city = JSON.parse(r.address).cityMunName ?? null;
        } catch {
          /* ignore */
        }
        return { product: r.product, city, hoursAgo: Math.max(1, Math.round((Date.now() - Date.parse(r.created_at)) / 3_600_000)) };
      })
  );
});

// ---------- Checkout ----------

const ADDRESS_FIELDS = [
  "recipientName", "mobileNumber", "regionCode", "regionName", "provinceCode", "provinceName",
  "cityMunCode", "cityMunName", "barangayCode", "barangayName", "streetAddress", "zipCode",
] as const;
const COURIERS = ["J&T", "LBC", "NinjaVan", "SameDayMetroManila", "StorePickup"];
const OFFLINE_CHANNELS = ["COD", "BankTransfer"];
const ONLINE_CHANNELS = ["GCash", "Maya", "QRPh", "Card", "CardInstallment", "BillEase"];

publicRoutes.post("/checkout/quote", async (c) => {
  const b = await readBody(c);
  try {
    return c.json(await priceCart(c.env.DB, b.items, str(b.courierMethod) ?? "", str(b.couponCode)));
  } catch (err) {
    if (err instanceof CheckoutError) return bad(c, err.message);
    throw err;
  }
});

publicRoutes.post("/checkout/place-order", async (c) => {
  const db = c.env.DB;
  const b = await readBody(c);
  const email = str(b.customerEmail)?.trim() ?? "";
  const mobile = str(b.customerMobile) ?? "";
  const courier = str(b.courierMethod) ?? "";
  const channel = str(b.paymentChannel) ?? "";
  const proofUrl = str(b.bankProofUrl);
  const address = (b.shippingAddress ?? {}) as Record<string, unknown>;

  if (!isEmail(email)) return bad(c, "A valid email address is required.");
  if (!isValidPhMobile(mobile)) return bad(c, "Mobile number must be a valid Philippine number (+63 9XX XXX XXXX).");
  if (ADDRESS_FIELDS.some((f) => !isText(address[f], 300)) || !isOptText(address.landmark, 200))
    return bad(c, "Please complete the delivery address.");
  if (!COURIERS.includes(courier)) return bad(c, "Unknown courier.");
  if (courier === "SameDayMetroManila" && address.regionCode !== NCR_REGION_CODE)
    return bad(c, "Same-day Lalamove/Grab delivery is available for Metro Manila (NCR) only.");
  const online = ONLINE_CHANNELS.includes(channel);
  if (!online && !OFFLINE_CHANNELS.includes(channel)) return bad(c, "Unknown payment method.");
  if (online && !onlinePaymentsEnabled(c))
    return bad(c, "Online payments are not available yet. Please choose Cash on Delivery or Bank Transfer.");
  if (channel === "BankTransfer" && !proofUrl) return bad(c, "Please upload your bank transfer receipt.");
  if (proofUrl && !/^\/uploads\/[0-9a-f-]{36}\.(jpg|png|pdf|webp)$/.test(proofUrl)) return bad(c, "Invalid receipt upload.");

  let quote;
  try {
    quote = await priceCart(db, b.items, courier, str(b.couponCode));
  } catch (err) {
    if (err instanceof CheckoutError) return bad(c, err.message);
    throw err;
  }

  if (channel === "COD") {
    const codMax = settingNum(await getSettings(db), SETTING.CodMaxPhp, 25000);
    if (quote.totalPhp > codMax)
      return bad(c, `COD is limited to orders up to ₱${codMax.toLocaleString("en-PH")}. Please choose another payment method.`);
  }

  // Friendly per-item stock message (the database trigger is the real guard against overselling).
  const qty = new Map<string, number>();
  for (const l of quote.items) qty.set(l.variantId, (qty.get(l.variantId) ?? 0) + l.quantity);
  for (const [id, need] of qty) {
    const v = await first<{ avail: number }>(db, "SELECT on_hand - reserved AS avail FROM variants WHERE id = ?", id);
    const line = quote.items.find((l) => l.variantId === id)!;
    if (!v || v.avail < need) return bad(c, `Insufficient stock for ${line.productName} (${line.variantTitle}).`);
  }

  const now = nowIso();
  const orderId = uuid();
  const orderNumber = newOrderNumber();
  const userId = c.get("user")?.id ?? null;
  const normalizedAddress = Object.fromEntries(
    [...ADDRESS_FIELDS, "landmark"].map((f) => [f, typeof address[f] === "string" ? (address[f] as string).trim() : null])
  );
  normalizedAddress.mobileNumber = normalizePhMobile(String(normalizedAddress.mobileNumber));

  const paymentStatus = channel === "BankTransfer" ? "AwaitingVerification" : "Pending";
  const gateway = online ? (["PayMongo", "Xendit", "HitPay"].includes(String(b.paymentGateway)) ? String(b.paymentGateway) : "PayMongo") : channel;
  const sessionId = online ? `${gateway.toLowerCase()}_sbx_${uuid().replace(/-/g, "").slice(0, 16)}` : null;

  const statements = [
    stmt(
      db,
      `INSERT INTO orders (id, order_number, user_id, email, mobile, address, courier, subtotal, discount, shipping_fee, tax, total, coupon_code, status, stock_state, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,'Pending','reserved',?)`,
      orderId, orderNumber, userId, email, normalizePhMobile(mobile), JSON.stringify(normalizedAddress), courier,
      quote.subtotalPhp, quote.discountPhp, quote.shippingFeePhp, quote.taxPhp, quote.totalPhp, quote.appliedCouponCode, now
    ),
    ...quote.items.flatMap((l) => [
      stmt(
        db,
        "INSERT INTO order_items (id, order_id, variant_id, product_name, variant_title, sku, quantity, unit_price, line_total) VALUES (?,?,?,?,?,?,?,?,?)",
        uuid(), orderId, l.variantId, l.productName, l.variantTitle, l.sku, l.quantity, l.unitPricePhp, l.lineTotalPhp
      ),
      stmt(db, "UPDATE variants SET reserved = reserved + ? WHERE id = ?", l.quantity, l.variantId),
    ]),
    stmt(db, "INSERT INTO order_history (id, order_id, from_status, to_status, note, created_at) VALUES (?,?,NULL,'Pending',?,?)",
      uuid(), orderId, "Order created; stock reserved.", now),
    stmt(db, "INSERT INTO payments (id, order_id, gateway, channel, status, amount, session_id, proof_url, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
      uuid(), orderId, gateway, channel, paymentStatus, quote.totalPhp, sessionId, proofUrl, now),
  ];
  if (quote.appliedCouponCode)
    statements.push(stmt(db, "UPDATE coupons SET used_count = used_count + 1 WHERE code = ?", quote.appliedCouponCode));

  try {
    await db.batch(statements);
  } catch (err) {
    const msg = String((err as Error)?.message ?? err);
    if (msg.includes("INSUFFICIENT_STOCK")) return bad(c, "Some items just sold out. Please review your cart and try again.", 409);
    if (msg.includes("COUPON_USED_UP")) return bad(c, `Coupon ${quote.appliedCouponCode} is no longer available.`, 409);
    if (msg.includes("UNIQUE")) return bad(c, "Please try placing your order again.", 409);
    throw err;
  }

  return c.json({
    orderId,
    orderNumber,
    totalPhp: quote.totalPhp,
    status: "Pending",
    paymentStatus,
    // Sandbox gateways return straight to the success page.
    paymentRedirectUrl: online ? `/checkout/success?order=${encodeURIComponent(orderNumber)}&session=${sessionId}&sandbox=1` : null,
    gatewaySessionId: sessionId,
  });
});

publicRoutes.get("/checkout/track/:orderNumber", async (c) => {
  const db = c.env.DB;
  const email = (c.req.query("email") ?? "").trim().toLowerCase();
  const order = await first<{ id: string; order_number: string; status: string; courier: string; total: number; created_at: string }>(
    db, "SELECT id, order_number, status, courier, total, created_at FROM orders WHERE order_number = ? AND lower(email) = ?",
    c.req.param("orderNumber").trim().toUpperCase(), email
  );
  if (!order) return bad(c, "Order not found.", 404);
  const [items, history, shipments] = await Promise.all([
    all(db, "SELECT product_name AS productName, variant_title AS variantTitle, sku, quantity, unit_price AS unitPricePhp, line_total AS lineTotalPhp FROM order_items WHERE order_id = ?", order.id),
    all(db, "SELECT from_status AS fromStatus, to_status AS toStatus, created_at AS createdAt FROM order_history WHERE order_id = ? ORDER BY created_at", order.id),
    all(db, "SELECT courier, tracking_number AS trackingNumber, estimated_delivery AS estimatedDelivery, shipped_at AS shippedAt, delivered_at AS deliveredAt FROM shipments WHERE order_id = ?", order.id),
  ]);
  return c.json({
    orderNumber: order.order_number, status: order.status, courierMethod: order.courier, totalPhp: order.total,
    createdAt: order.created_at, items, history, shipments,
  });
});

// ---------- Customer service forms ----------

publicRoutes.post("/privacy/requests", async (c) => {
  const b = await readBody(c);
  const email = str(b.email)?.trim() ?? "";
  if (!isEmail(email)) return bad(c, "A valid email address is required.");
  if (!["Export", "Deletion", "ConsentWithdraw"].includes(String(b.requestType))) return bad(c, "RequestType must be one of: Export, Deletion, ConsentWithdraw.");
  if (!isOptText(b.notes, 2000)) return bad(c, "Notes must be 2000 characters or fewer.");
  const id = uuid();
  await run(c.env.DB, "INSERT INTO privacy_requests (id, email, request_type, notes, created_at) VALUES (?,?,?,?,?)",
    id, email, b.requestType, str(b.notes)?.trim() || null, nowIso());
  return c.json({ id, status: "Pending", message: "Your Data Privacy Act of 2012 request has been logged." });
});

publicRoutes.post("/support/trade-in", async (c) => {
  const b = await readBody(c);
  if (!isText(b.customerName, 120)) return bad(c, "Full name is required (max 120 characters).");
  if (!isEmail(b.customerEmail)) return bad(c, "A valid email address is required.");
  if (!isValidPhMobile(String(b.customerMobile ?? ""))) return bad(c, "Mobile must be a valid Philippine number (+63 9XX XXX XXXX).");
  if (!isText(b.deviceModel, 200)) return bad(c, "Device model is required (max 200 characters).");
  if (!isText(b.conditionNotes, 2000)) return bad(c, "Condition notes are required (max 2000 characters).");
  const id = uuid();
  await run(c.env.DB,
    "INSERT INTO trade_ins (id, customer_name, customer_email, customer_mobile, device_model, condition_notes, created_at) VALUES (?,?,?,?,?,?,?)",
    id, b.customerName.trim(), b.customerEmail.trim(), normalizePhMobile(String(b.customerMobile)), b.deviceModel.trim(), b.conditionNotes.trim(), nowIso());
  return c.json({ id, status: "Submitted" });
});

publicRoutes.post("/support/warranty", async (c) => {
  const b = await readBody(c);
  if (!isText(b.orderNumber, 40)) return bad(c, "Order number is required.");
  if (!isOptText(b.serialOrImei, 64)) return bad(c, "Serial / IMEI is too long.");
  if (!isEmail(b.customerEmail)) return bad(c, "A valid email address is required.");
  if (!isValidPhMobile(String(b.customerMobile ?? ""))) return bad(c, "Mobile must be a valid Philippine number (+63 9XX XXX XXXX).");
  if (!isText(b.issueSummary, 2000)) return bad(c, "Please describe the issue (max 2000 characters).");
  const id = uuid();
  await run(c.env.DB,
    "INSERT INTO warranty_claims (id, order_number, serial_or_imei, customer_email, customer_mobile, issue_summary, created_at) VALUES (?,?,?,?,?,?,?)",
    id, b.orderNumber.trim().toUpperCase(), str(b.serialOrImei)?.trim() || null, b.customerEmail.trim(),
    normalizePhMobile(String(b.customerMobile)), b.issueSummary.trim(), nowIso());
  return c.json({ id, status: "Open" });
});

// ---------- Bank-transfer receipt upload (stored privately in KV; staff-only download) ----------

const MAX_UPLOAD = 5 * 1024 * 1024;

function detectType(h: Uint8Array): { ext: string; type: string } | null {
  if (h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  if (h[0] === 0x89 && h[1] === 0x50 && h[2] === 0x4e && h[3] === 0x47) return { ext: "png", type: "image/png" };
  if (h[0] === 0x25 && h[1] === 0x50 && h[2] === 0x44 && h[3] === 0x46) return { ext: "pdf", type: "application/pdf" };
  if (h[0] === 0x52 && h[1] === 0x49 && h[2] === 0x46 && h[3] === 0x46 && h[8] === 0x57 && h[9] === 0x45 && h[10] === 0x42 && h[11] === 0x50)
    return { ext: "webp", type: "image/webp" };
  return null;
}

publicRoutes.post("/uploads/bank-proof", async (c) => {
  if (Number(c.req.header("content-length") ?? 0) > MAX_UPLOAD + 64 * 1024) return bad(c, "Receipts must be 5 MB or smaller.");
  const form = await c.req.parseBody().catch(() => null);
  const file = form?.file;
  if (!file || typeof file === "string" || file.size === 0) return bad(c, "Choose a receipt image to upload.");
  if (file.size > MAX_UPLOAD) return bad(c, "Receipts must be 5 MB or smaller.");
  const bytes = await file.arrayBuffer();
  const kind = detectType(new Uint8Array(bytes.slice(0, 12)));
  if (!kind) return bad(c, "Upload a JPEG, PNG, WebP or PDF receipt.");
  const name = `${uuid()}.${kind.ext}`;
  await c.env.UPLOADS.put(`receipts/${name}`, bytes, { metadata: { contentType: kind.type } });
  return c.json({ url: `/uploads/${name}` });
});

// ---------- Signed-in customer ----------

publicRoutes.get("/account/orders", requireRoles(), async (c) => {
  const db = c.env.DB;
  const orders = await all<{ id: string; orderNumber: string; status: string; totalPhp: number; createdAt: string; customerEmail: string }>(
    db,
    "SELECT id, order_number AS orderNumber, status, total AS totalPhp, created_at AS createdAt, email AS customerEmail FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 50",
    c.get("user")!.id
  );
  const items = orders.length
    ? await all<{ order_id: string; productName: string; variantTitle: string; quantity: number }>(
        db,
        `SELECT order_id, product_name AS productName, variant_title AS variantTitle, quantity FROM order_items WHERE order_id IN (${orders.map(() => "?").join(",")})`,
        ...orders.map((o) => o.id)
      )
    : [];
  return c.json(
    orders.map(({ id, ...o }) => ({
      ...o,
      totalPhp: round2(o.totalPhp),
      items: items.filter((i) => i.order_id === id).map(({ order_id: _omit, ...i }) => i),
    }))
  );
});
