import { Hono } from "hono";
import type { AppEnv, D1PreparedStatement } from "../types";
import { ADMIN_ROLES, ROLES, requireRoles } from "../auth";
import { confirmPaymentStatements, releaseStatements } from "../orders";
import { MAX_PASSWORD, MIN_PASSWORD, hashPassword } from "../security";
import {
  type Ctx, CONDITIONS, ORDER_STATUSES, PUBLISH_STATUSES, SETTING, all, auditStmt, bad, bool, daysAgoIso, first, getSettings, isEmail,
  isHex, isOptText, isText, num, nowIso, putSetting, readBody, round2, run, settingBool, settingNum, settingText, slugify, stmt,
  str, trimmed, uuid,
} from "../util";

export const adminRoutes = new Hono<AppEnv>();
const any = requireRoles(ROLES.admin);

// ---------- Dashboard & reports ----------

adminRoutes.get("/dashboard", any, async (c) => {
  const db = c.env.DB;
  const days = Math.min(365, Math.max(1, Number(c.req.query("days")) || 30));
  const since = daysAgoIso(days);
  const [totals, byStatus, pending, lowStock, recent] = await Promise.all([
    first<{ total: number | null; n: number }>(db, "SELECT SUM(total) AS total, COUNT(*) AS n FROM orders WHERE created_at >= ? AND status <> 'Cancelled'", since),
    all(db, "SELECT status, COUNT(*) AS count FROM orders WHERE created_at >= ? GROUP BY status", since),
    first<{ n: number }>(db, "SELECT COUNT(*) AS n FROM payments WHERE status = 'AwaitingVerification'"),
    all(db,
      `SELECT v.sku, p.name AS product, v.title AS variant, v.on_hand - v.reserved AS available, v.reorder_level AS reorderLevel
       FROM variants v JOIN products p ON p.id = v.product_id WHERE v.is_active = 1 AND v.on_hand - v.reserved <= v.reorder_level ORDER BY available`),
    all(db, "SELECT id, order_number AS orderNumber, status, total AS totalPhp, created_at AS createdAt FROM orders ORDER BY created_at DESC LIMIT 5"),
  ]);
  const total = round2(totals?.total ?? 0);
  const count = totals?.n ?? 0;
  return c.json({
    days, totalSalesPhp: total, orderCount: count, averageOrderPhp: count ? round2(total / count) : 0,
    ordersByStatus: byStatus, pendingVerifications: pending?.n ?? 0, lowStock, recentOrders: recent,
  });
});

/** RFC 4180 quoting + spreadsheet formula-injection guard. */
const csv = (v: unknown) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};

adminRoutes.get("/reports/orders.csv", requireRoles(ROLES.orders), async (c) => {
  const days = Math.min(3650, Math.max(1, Number(c.req.query("days")) || 365));
  const rows = await all<{ order_number: string; email: string; mobile: string; courier: string; status: string; total: number; created_at: string }>(
    c.env.DB, "SELECT order_number, email, mobile, courier, status, total, created_at FROM orders WHERE created_at >= ? ORDER BY created_at DESC", daysAgoIso(days)
  );
  const lines = ["OrderNumber,Email,Mobile,Courier,Status,TotalPhp,CreatedAt",
    ...rows.map((o) => [csv(o.order_number), csv(o.email), csv(o.mobile), csv(o.courier), csv(o.status), o.total.toFixed(2), o.created_at].join(","))];
  await auditStmt(c, "Report.OrdersExported", "Order", "*", null, { days, count: rows.length }).run();
  return c.body(lines.join("\r\n") + "\r\n", 200, {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": 'attachment; filename="rg-gadget-orders.csv"',
  });
});

adminRoutes.get("/audit-logs", requireRoles(ROLES.settings), async (c) =>
  c.json(await all(c.env.DB, "SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100")));

// ---------- Store settings ----------

async function loadStoreSettings(c: Ctx) {
  const s = await getSettings(c.env.DB);
  return {
    legalName: settingText(s, SETTING.LegalName),
    dtiNumber: settingText(s, SETTING.DtiNumber),
    storeAddress: settingText(s, SETTING.StoreAddress),
    phone: settingText(s, SETTING.Phone),
    email: settingText(s, SETTING.Email),
    warrantyTerms: settingText(s, SETTING.WarrantyTerms),
    codMaxPhp: settingNum(s, SETTING.CodMaxPhp, 25000),
    freeShippingThresholdPhp: settingNum(s, SETTING.FreeShippingThresholdPhp, 5000),
    bankTransferInstructions: settingText(s, SETTING.BankTransferInstructions),
  };
}

adminRoutes.get("/settings/store", requireRoles(ROLES.settings), async (c) => c.json(await loadStoreSettings(c)));

adminRoutes.put("/settings/store", requireRoles(ROLES.settings), async (c) => {
  const b = await readBody(c);
  const texts: [string, unknown][] = [
    [SETTING.LegalName, b.legalName], [SETTING.DtiNumber, b.dtiNumber], [SETTING.StoreAddress, b.storeAddress],
    [SETTING.Phone, b.phone], [SETTING.Email, b.email], [SETTING.WarrantyTerms, b.warrantyTerms],
    [SETTING.BankTransferInstructions, b.bankTransferInstructions ?? ""],
  ];
  if (texts.some(([, v]) => typeof v !== "string" || v.length > 2000)) return bad(c, "Each text setting must be 2000 characters or fewer.");
  const cod = num(b.codMaxPhp);
  const free = num(b.freeShippingThresholdPhp);
  if (cod == null || free == null || cod < 0 || free < 0 || cod > 10_000_000 || free > 10_000_000)
    return bad(c, "Amounts must be between 0 and 10,000,000.");
  const before = await loadStoreSettings(c);
  await c.env.DB.batch([
    ...texts.map(([k, v]) => putSetting(c.env.DB, k, (v as string).trim())),
    putSetting(c.env.DB, SETTING.CodMaxPhp, cod),
    putSetting(c.env.DB, SETTING.FreeShippingThresholdPhp, free),
    auditStmt(c, "Settings.StoreUpdated", "StoreSetting", "store", before, b),
  ]);
  return c.body(null, 204);
});

// ---------- Catalogue ----------

adminRoutes.get("/catalog/lookups", requireRoles(ROLES.catalog), async (c) => c.json({
  categories: await all(c.env.DB, "SELECT slug, name FROM categories ORDER BY sort_order"),
  brands: await all(c.env.DB, "SELECT slug, name FROM brands ORDER BY name"),
  conditions: CONDITIONS,
  publishStatuses: PUBLISH_STATUSES,
}));

adminRoutes.get("/products", requireRoles(ROLES.catalog), async (c) => {
  const db = c.env.DB;
  const products = await all<Record<string, unknown> & { id: string; is_pre_order: number }>(
    db,
    `SELECT id, name, slug, tagline, description, condition, publish_status AS publishStatus, is_pre_order, pre_order_eta AS preOrderEta,
            category_slug AS category, brand_slug AS brand, image_url AS imageUrl FROM products ORDER BY created_at DESC`
  );
  const variants = await all<Record<string, unknown> & { product_id: string; is_active: number }>(
    db,
    `SELECT id, product_id, sku, title, color_name AS colorName, color_hex AS colorHex, backdrop_hex AS backdropHex, price AS pricePhp,
            compare_at AS compareAtPhp, is_active, on_hand - reserved AS stock FROM variants ORDER BY is_default DESC, sku`
  );
  return c.json(products.map(({ is_pre_order, ...p }) => ({
    ...p,
    isPreOrder: !!is_pre_order,
    variants: variants.filter((v) => v.product_id === p.id).map(({ product_id: _p, is_active, ...v }) => ({ ...v, isActive: !!is_active })),
  })));
});

/** Optional product photo: empty clears it; otherwise an https URL. */
const isImageUrl = (v: unknown) =>
  v == null ||
  (typeof v === "string" &&
    (v.trim() === "" ||
      /^\/products\/[a-z0-9-]+\.(png|jpe?g|webp)$/.test(v.trim()) ||
      (/^https:\/\/[^\s"'<>]+$/.test(v.trim()) && v.trim().length <= 500)));

function variantError(v: Record<string, unknown>): string | null {
  if (!isText(v.sku, 64)) return "SKU is required (max 64 characters).";
  if (!isText(v.title, 120)) return "Variant title is required (max 120 characters).";
  if (!isOptText(v.colorName, 60)) return "Colour name is too long.";
  const price = num(v.pricePhp);
  if (price == null || price <= 0 || price > 10_000_000) return "Price must be between ₱1 and ₱10,000,000.";
  const cmp = v.compareAtPhp == null ? 0 : num(v.compareAtPhp);
  if (cmp == null || cmp < 0 || cmp > 10_000_000) return "Compare-at price must be between ₱0 and ₱10,000,000.";
  if ((v.colorHex != null && !isHex(v.colorHex)) || (v.backdropHex != null && !isHex(v.backdropHex))) return "Colours must be #RRGGBB.";
  return null;
}

adminRoutes.post("/products", requireRoles(ROLES.catalog), async (c) => {
  const db = c.env.DB;
  const b = await readBody(c);
  const v = (b.variant ?? {}) as Record<string, unknown>;
  if (!isText(b.name, 160)) return bad(c, "Product name is required (max 160 characters).");
  if (!isOptText(b.tagline, 200) || !isOptText(b.description, 4000)) return bad(c, "Tagline (200) or description (4000) is too long.");
  if (!isImageUrl(b.imageUrl)) return bad(c, "Image must be an https:// link (max 500 characters) or a /products/ photo path.");
  if (!CONDITIONS.includes(String(b.condition))) return bad(c, "Unknown condition.");
  if (!PUBLISH_STATUSES.includes(String(b.publishStatus))) return bad(c, "Unknown publish status.");
  const vErr = variantError(v);
  if (vErr) return bad(c, vErr);
  const stock = num(v.initialStock) ?? 0;
  if (!Number.isInteger(stock) || stock < 0 || stock > 100_000) return bad(c, "Initial stock must be between 0 and 100,000.");
  if (!(await first(db, "SELECT 1 FROM categories WHERE slug = ?", str(b.categorySlug))) || !(await first(db, "SELECT 1 FROM brands WHERE slug = ?", str(b.brandSlug))))
    return bad(c, "Unknown category or brand.");
  const slug = slugify(b.name);
  if (!slug) return bad(c, "Product name must contain letters or numbers.");
  if (await first(db, "SELECT 1 FROM products WHERE slug = ?", slug)) return bad(c, `A product with slug '${slug}' already exists.`, 409);
  const sku = String(v.sku).trim().toUpperCase();
  if (await first(db, "SELECT 1 FROM variants WHERE sku = ?", sku)) return bad(c, `SKU '${sku}' already exists.`, 409);

  const productId = uuid();
  const cmp = num(v.compareAtPhp);
  await db.batch([
    stmt(db,
      `INSERT INTO products (id, slug, name, tagline, description, category_slug, brand_slug, condition, publish_status, image_url, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      productId, slug, b.name.trim(), trimmed(b.tagline) || null, trimmed(b.description) || null, b.categorySlug, b.brandSlug, b.condition, b.publishStatus,
      trimmed(b.imageUrl) || null, nowIso()),
    stmt(db,
      `INSERT INTO variants (id, product_id, sku, title, color_name, color_hex, backdrop_hex, price, compare_at, is_default, on_hand)
       VALUES (?,?,?,?,?,?,?,?,?,1,?)`,
      uuid(), productId, sku, String(v.title).trim(), trimmed(v.colorName) || null, str(v.colorHex), str(v.backdropHex), num(v.pricePhp), cmp && cmp > 0 ? cmp : null, stock),
    auditStmt(c, "Product.Created", "Product", productId, null, { name: b.name, slug, sku, price: v.pricePhp }),
  ]);
  return c.json({ id: productId, slug });
});

adminRoutes.patch("/products/:id", requireRoles(ROLES.catalog), async (c) => {
  const db = c.env.DB;
  const id = c.req.param("id");
  const b = await readBody(c);
  const p = await first<Record<string, unknown>>(db, "SELECT name, tagline, publish_status, condition, is_pre_order FROM products WHERE id = ?", id);
  if (!p) return bad(c, "Product not found.", 404);
  if (b.name != null && !isText(b.name, 160)) return bad(c, "Product name must be 1–160 characters.");
  if (!isOptText(b.tagline, 200) || !isOptText(b.description, 4000) || !isOptText(b.preOrderEta, 120)) return bad(c, "A text field is too long.");
  if (b.publishStatus != null && !PUBLISH_STATUSES.includes(String(b.publishStatus))) return bad(c, "Unknown publish status.");
  if (b.condition != null && !CONDITIONS.includes(String(b.condition))) return bad(c, "Unknown condition.");
  if (!isImageUrl(b.imageUrl)) return bad(c, "Image must be an https:// link (max 500 characters) or a /products/ photo path.");

  const sets: string[] = [];
  const vals: unknown[] = [];
  const set = (col: string, v: unknown) => { sets.push(`${col} = ?`); vals.push(v); };
  if (typeof b.name === "string") set("name", b.name.trim());
  if (typeof b.tagline === "string") set("tagline", b.tagline.trim());
  if (typeof b.description === "string") set("description", b.description.trim());
  if (typeof b.condition === "string") set("condition", b.condition);
  if (bool(b.isPreOrder) != null) set("is_pre_order", b.isPreOrder ? 1 : 0);
  if (typeof b.preOrderEta === "string") set("pre_order_eta", b.preOrderEta.trim());
  if (typeof b.publishStatus === "string") set("publish_status", b.publishStatus);
  if (typeof b.imageUrl === "string") set("image_url", b.imageUrl.trim() || null);
  set("updated_at", nowIso());
  await c.env.DB.batch([
    stmt(db, `UPDATE products SET ${sets.join(", ")} WHERE id = ?`, ...vals, id),
    auditStmt(c, "Product.Updated", "Product", id, p, b),
  ]);
  return c.body(null, 204);
});

adminRoutes.patch("/variants/:id", requireRoles(ROLES.catalog), async (c) => {
  const db = c.env.DB;
  const id = c.req.param("id");
  const b = await readBody(c);
  const v = await first<Record<string, unknown>>(db, "SELECT price, compare_at, backdrop_hex, is_active, title FROM variants WHERE id = ?", id);
  if (!v) return bad(c, "Variant not found.", 404);
  const price = num(b.pricePhp);
  const cmp = num(b.compareAtPhp);
  if (b.pricePhp != null && (price == null || price <= 0 || price > 10_000_000)) return bad(c, "Price must be between ₱1 and ₱10,000,000.");
  if (b.compareAtPhp != null && (cmp == null || cmp < 0 || cmp > 10_000_000)) return bad(c, "Compare-at price must be between ₱0 and ₱10,000,000.");
  if (b.backdropHex != null && !isHex(b.backdropHex)) return bad(c, "Backdrop must be a #RRGGBB colour.");
  if (b.title != null && !isText(b.title, 120)) return bad(c, "Variant title must be 1–120 characters.");

  const sets: string[] = [];
  const vals: unknown[] = [];
  const set = (col: string, val: unknown) => { sets.push(`${col} = ?`); vals.push(val); };
  if (price != null) set("price", price);
  if (cmp != null) set("compare_at", cmp === 0 ? null : cmp);
  if (typeof b.backdropHex === "string") set("backdrop_hex", b.backdropHex);
  if (bool(b.isActive) != null) set("is_active", b.isActive ? 1 : 0);
  if (typeof b.title === "string") set("title", b.title.trim());
  if (sets.length === 0) return c.body(null, 204);
  await db.batch([stmt(db, `UPDATE variants SET ${sets.join(", ")} WHERE id = ?`, ...vals, id), auditStmt(c, "Variant.Updated", "ProductVariant", id, v, b)]);
  return c.body(null, 204);
});

adminRoutes.get("/serials", requireRoles(ROLES.catalog), async (c) => {
  const q = (c.req.query("q") ?? "").trim().toUpperCase();
  return c.json(await all(c.env.DB,
    `SELECT s.id, s.serial AS serialOrImei, s.status, s.created_at AS createdAt, v.sku, p.name AS product
     FROM serials s JOIN variants v ON v.id = s.variant_id JOIN products p ON p.id = v.product_id
     WHERE (? = '' OR s.serial LIKE '%' || ? || '%') ORDER BY s.created_at DESC LIMIT 100`, q, q));
});

adminRoutes.post("/serials", requireRoles(ROLES.catalog), async (c) => {
  const db = c.env.DB;
  const b = await readBody(c);
  const serial = trimmed(b.serialOrImei)?.toUpperCase() ?? "";
  if (!isText(serial, 64)) return bad(c, "Serial / IMEI is required (max 64 characters).");
  const v = await first<{ sku: string }>(db, "SELECT sku FROM variants WHERE id = ?", str(b.variantId));
  if (!v) return bad(c, "Unknown variant.");
  if (await first(db, "SELECT 1 FROM serials WHERE serial = ?", serial)) return bad(c, "This serial / IMEI is already registered.", 409);
  const id = uuid();
  await db.batch([
    stmt(db, "INSERT INTO serials (id, variant_id, serial, created_at) VALUES (?,?,?,?)", id, b.variantId, serial, nowIso()),
    auditStmt(c, "Serial.Registered", "ProductSerial", id, null, { serial, sku: v.sku }),
  ]);
  return c.json({ id });
});

// ---------- Inventory (one location: MNL-MAIN; row id = variant id) ----------

adminRoutes.get("/inventory", requireRoles(ROLES.inventory), async (c) => c.json(await all(c.env.DB,
  `SELECT v.id, v.sku, p.name AS product, v.title AS variant, 'MNL-MAIN' AS location, v.on_hand AS quantityOnHand,
          v.reserved AS quantityReserved, v.on_hand - v.reserved AS available, v.reorder_level AS reorderLevel
   FROM variants v JOIN products p ON p.id = v.product_id ORDER BY p.name, v.sku`)));

adminRoutes.post("/inventory/:id/adjust", requireRoles(ROLES.inventory), async (c) => {
  const db = c.env.DB;
  const id = c.req.param("id");
  const b = await readBody(c);
  const delta = num(b.delta);
  if (delta == null || !Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 10_000) return bad(c, "Delta must be between -10,000 and 10,000 and not zero.");
  if (!isText(b.reason, 200)) return bad(c, "A reason is required (max 200 characters).");
  const v = await first<{ on_hand: number; reserved: number }>(db, "SELECT on_hand, reserved FROM variants WHERE id = ?", id);
  if (!v) return bad(c, "Inventory item not found.", 404);
  if (v.on_hand + delta < v.reserved) return bad(c, `On-hand stock cannot drop below the ${v.reserved} unit(s) reserved for open orders.`);
  try {
    await db.batch([
      stmt(db, "UPDATE variants SET on_hand = on_hand + ? WHERE id = ?", delta, id),
      stmt(db, "INSERT INTO inventory_adjustments (id, variant_id, delta, reason, actor_id, created_at) VALUES (?,?,?,?,?,?)",
        uuid(), id, delta, b.reason.trim(), c.get("user")!.id, nowIso()),
      auditStmt(c, "Inventory.Adjusted", "InventoryItem", id, { quantityOnHand: v.on_hand }, { quantityOnHand: v.on_hand + delta, delta, reason: b.reason }),
    ]);
  } catch (err) {
    if (String(err).includes("INSUFFICIENT_STOCK")) return bad(c, "Stock changed while you were editing. Refresh and try again.", 409);
    throw err;
  }
  const after = await first<{ on_hand: number; reserved: number }>(db, "SELECT on_hand, reserved FROM variants WHERE id = ?", id);
  return c.json({ id, quantityOnHand: after!.on_hand, quantityReserved: after!.reserved, available: after!.on_hand - after!.reserved });
});

adminRoutes.patch("/inventory/:id", requireRoles(ROLES.inventory), async (c) => {
  const id = c.req.param("id");
  const level = num((await readBody(c)).reorderLevel);
  if (level == null || !Number.isInteger(level) || level < 0 || level > 10_000) return bad(c, "Reorder level must be between 0 and 10,000.");
  const v = await first<{ reorder_level: number }>(c.env.DB, "SELECT reorder_level FROM variants WHERE id = ?", id);
  if (!v) return bad(c, "Inventory item not found.", 404);
  await c.env.DB.batch([
    stmt(c.env.DB, "UPDATE variants SET reorder_level = ? WHERE id = ?", level, id),
    auditStmt(c, "Inventory.ReorderLevelChanged", "InventoryItem", id, { reorderLevel: v.reorder_level }, { reorderLevel: level }),
  ]);
  return c.body(null, 204);
});

// ---------- Orders ----------

interface OrderRow {
  id: string; order_number: string; status: string; stock_state: string; email: string; mobile: string; courier: string;
  subtotal: number; discount: number; shipping_fee: number; tax: number; total: number; coupon_code: string | null;
  address: string; created_at: string; updated_at: string | null;
}

adminRoutes.get("/orders", requireRoles(ROLES.orders), async (c) => {
  const db = c.env.DB;
  const status = c.req.query("status") ?? "";
  const q = (c.req.query("q") ?? "").trim().toLowerCase();
  const page = Math.max(1, Number(c.req.query("page")) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(c.req.query("pageSize")) || 25));
  const where = "(? = '' OR ? = 'All' OR o.status = ?) AND (? = '' OR lower(o.order_number) LIKE '%' || ? || '%' OR lower(o.email) LIKE '%' || ? || '%')";
  const args = [status, status, status, q, q, q];
  const total = await first<{ n: number }>(db, `SELECT COUNT(*) AS n FROM orders o WHERE ${where}`, ...args);
  const items = await all<Record<string, unknown> & { pay_channel: string | null; pay_status: string | null }>(db,
    `SELECT o.id, o.order_number AS orderNumber, o.email AS customerEmail, o.mobile AS customerMobile, o.courier AS courierMethod,
            o.status, o.total AS totalPhp, o.created_at AS createdAt,
            (SELECT COALESCE(SUM(quantity), 0) FROM order_items i WHERE i.order_id = o.id) AS itemCount,
            (SELECT channel FROM payments p WHERE p.order_id = o.id ORDER BY created_at DESC LIMIT 1) AS pay_channel,
            (SELECT status FROM payments p WHERE p.order_id = o.id ORDER BY created_at DESC LIMIT 1) AS pay_status
     FROM orders o WHERE ${where} ORDER BY o.created_at DESC LIMIT ? OFFSET ?`,
    ...args, pageSize, (page - 1) * pageSize);
  return c.json({
    total: total?.n ?? 0, page, pageSize,
    items: items.map(({ pay_channel, pay_status, ...o }) => ({ ...o, payment: pay_channel ? { channel: pay_channel, status: pay_status } : null })),
  });
});

adminRoutes.get("/orders/uploads/:file", requireRoles(ROLES.orders), async (c) => {
  const file = c.req.param("file");
  if (!/^[0-9a-f-]{36}\.(jpg|png|pdf|webp)$/.test(file)) return bad(c, "Not found.", 404);
  const { value, metadata } = await c.env.UPLOADS.getWithMetadata<{ contentType?: string }>(`receipts/${file}`, "arrayBuffer");
  if (!value) return bad(c, "Not found.", 404);
  return c.body(value, 200, {
    "Content-Type": metadata?.contentType ?? "application/octet-stream",
    "Content-Disposition": `inline; filename="${file}"`,
    "Cache-Control": "private, no-store",
  });
});

adminRoutes.get("/orders/:id", requireRoles(ROLES.orders), async (c) => {
  const db = c.env.DB;
  const id = c.req.param("id");
  const o = await first<OrderRow>(db, "SELECT * FROM orders WHERE id = ?", id);
  if (!o) return bad(c, "Order not found.", 404);
  const [items, history, payments, shipments] = await Promise.all([
    all(db, "SELECT product_name AS productName, variant_title AS variantTitle, sku, quantity, unit_price AS unitPricePhp, line_total AS lineTotalPhp FROM order_items WHERE order_id = ?", id),
    all(db, "SELECT from_status AS fromStatus, to_status AS toStatus, note, created_at AS createdAt FROM order_history WHERE order_id = ? ORDER BY created_at", id),
    all<{ proofUrl: string | null }>(db, "SELECT id, gateway, channel, status, amount AS amountPhp, paid_at AS paidAt, proof_url AS proofUrl FROM payments WHERE order_id = ? ORDER BY created_at", id),
    all(db, "SELECT id, courier, tracking_number AS trackingNumber, estimated_delivery AS estimatedDelivery, shipped_at AS shippedAt, delivered_at AS deliveredAt FROM shipments WHERE order_id = ?", id),
  ]);
  let shippingAddress = null;
  try { shippingAddress = JSON.parse(o.address); } catch { /* malformed: show none */ }
  return c.json({
    id: o.id, orderNumber: o.order_number, status: o.status, customerEmail: o.email, customerMobile: o.mobile, courierMethod: o.courier,
    subtotalPhp: o.subtotal, discountPhp: o.discount, shippingFeePhp: o.shipping_fee, taxPhp: o.tax, totalPhp: o.total,
    couponCode: o.coupon_code, createdAt: o.created_at, updatedAt: o.updated_at, shippingAddress, items, history,
    payments: payments.map((p) => ({ ...p, proofUrl: p.proofUrl?.startsWith("/uploads/") ? `/api/v1/admin/orders/uploads/${p.proofUrl.slice(9)}` : p.proofUrl })),
    shipments,
  });
});

adminRoutes.patch("/orders/:id/status", requireRoles(ROLES.orders), async (c) => {
  const db = c.env.DB;
  const id = c.req.param("id");
  const b = await readBody(c);
  const status = String(b.status ?? "");
  if (!ORDER_STATUSES.includes(status)) return bad(c, `Unknown status. Allowed: ${ORDER_STATUSES.join(", ")}.`);
  if (!isOptText(b.note, 1000)) return bad(c, "Note must be 1000 characters or fewer.");
  const o = await first<OrderRow>(db, "SELECT id, status, stock_state FROM orders WHERE id = ?", id);
  if (!o) return bad(c, "Order not found.", 404);
  if (o.status === status) return c.json({ id, status });
  const statements: D1PreparedStatement[] = [
    stmt(db, "UPDATE orders SET status = ?, updated_at = ? WHERE id = ?", status, nowIso(), id),
    stmt(db, "INSERT INTO order_history (id, order_id, from_status, to_status, note, actor_id, created_at) VALUES (?,?,?,?,?,?,?)",
      uuid(), id, o.status, status, str(b.note), c.get("user")!.id, nowIso()),
    auditStmt(c, "Order.StatusChanged", "Order", id, { status: o.status }, { status }),
  ];
  if (status === "Cancelled") statements.push(...(await releaseStatements(db, o)));
  if (status === "Delivered") statements.push(stmt(db, "UPDATE shipments SET delivered_at = ? WHERE order_id = ? AND delivered_at IS NULL", nowIso(), id));
  await db.batch(statements);
  return c.json({ id, status });
});

adminRoutes.post("/orders/:id/shipments", requireRoles(ROLES.orders), async (c) => {
  const db = c.env.DB;
  const id = c.req.param("id");
  const b = await readBody(c);
  if (!isText(b.courier, 60) || !isText(b.trackingNumber, 80) || !isOptText(b.estimatedDelivery, 80))
    return bad(c, "Courier and tracking number are required (max 60 / 80 characters).");
  const o = await first<OrderRow>(db, "SELECT id, status FROM orders WHERE id = ?", id);
  if (!o) return bad(c, "Order not found.", 404);
  if (o.status === "Cancelled" || o.status === "Returned") return bad(c, `Cannot ship an order that is ${o.status}.`);
  const shipmentId = uuid();
  const now = nowIso();
  const statements = [
    stmt(db, "INSERT INTO shipments (id, order_id, courier, tracking_number, estimated_delivery, shipped_at) VALUES (?,?,?,?,?,?)",
      shipmentId, id, b.courier.trim(), b.trackingNumber.trim(), trimmed(b.estimatedDelivery) || null, now),
    auditStmt(c, "Order.Shipped", "Order", id, null, { courier: b.courier, trackingNumber: b.trackingNumber }),
  ];
  let status = o.status;
  if (["Pending", "Paid", "Packing"].includes(o.status)) {
    status = "Shipped";
    statements.push(
      stmt(db, "UPDATE orders SET status = 'Shipped', updated_at = ? WHERE id = ?", now, id),
      stmt(db, "INSERT INTO order_history (id, order_id, from_status, to_status, note, actor_id, created_at) VALUES (?,?,?,?,?,?,?)",
        uuid(), id, o.status, "Shipped", `Shipped via ${b.courier.trim()} (${b.trackingNumber.trim()}).`, c.get("user")!.id, now)
    );
  }
  await db.batch(statements);
  return c.json({ id: shipmentId, status });
});

adminRoutes.post("/orders/:id/payments/:pid/verify", requireRoles(ROLES.orders), async (c) => {
  const db = c.env.DB;
  const id = c.req.param("id");
  const pid = c.req.param("pid");
  const p = await first<{ id: string; status: string; channel: string; amount: number }>(db, "SELECT id, status, channel, amount FROM payments WHERE id = ? AND order_id = ?", pid, id);
  if (!p) return bad(c, "Payment not found.", 404);
  if (p.status === "Paid") return c.json({ id: pid, status: "Paid" });
  const o = await first<OrderRow>(db, "SELECT id, status, stock_state FROM orders WHERE id = ?", id);
  await db.batch([
    ...(await confirmPaymentStatements(db, o!, pid, `${p.channel} payment verified by staff.`, c.get("user")!.id)),
    auditStmt(c, "Payment.Verified", "Payment", pid, null, { channel: p.channel, amount: p.amount }),
  ]);
  return c.json({ id: pid, status: "Paid" });
});

// ---------- Marketing ----------

const mk = requireRoles(ROLES.marketing);

adminRoutes.get("/marketing/toggles", mk, async (c) => {
  const s = await getSettings(c.env.DB);
  return c.json({ spinWheelEnabled: settingBool(s, SETTING.SpinWheelEnabled), recentOrderToastEnabled: settingBool(s, SETTING.RecentOrderToastEnabled) });
});

adminRoutes.put("/marketing/toggles", mk, async (c) => {
  const b = await readBody(c);
  if (bool(b.spinWheelEnabled) == null || bool(b.recentOrderToastEnabled) == null) return bad(c, "Both toggles are required.");
  await c.env.DB.batch([
    putSetting(c.env.DB, SETTING.SpinWheelEnabled, b.spinWheelEnabled),
    putSetting(c.env.DB, SETTING.RecentOrderToastEnabled, b.recentOrderToastEnabled),
    auditStmt(c, "Marketing.TogglesUpdated", "StoreSetting", "marketing", null, b),
  ]);
  return c.body(null, 204);
});

adminRoutes.get("/marketing/coupons", mk, async (c) => {
  const rows = await all<Record<string, unknown> & { is_active: number }>(c.env.DB,
    `SELECT id, code, discount_type AS discountType, discount_value AS discountValue, min_spend AS minSpendPhp, max_uses AS maxUses,
            used_count AS usedCount, starts_at AS startsAt, ends_at AS endsAt, is_active FROM coupons ORDER BY code`);
  return c.json(rows.map(({ is_active, ...r }) => ({ ...r, isActive: !!is_active })));
});

adminRoutes.post("/marketing/coupons", mk, async (c) => {
  const b = await readBody(c);
  const code = trimmed(b.code)?.toUpperCase() ?? "";
  const type = String(b.discountType ?? "");
  const value = num(b.discountValue);
  const minSpend = num(b.minSpendPhp) ?? 0;
  const maxUses = b.maxUses == null ? null : num(b.maxUses);
  const startsAt = str(b.startsAt);
  const endsAt = str(b.endsAt);
  if (!/^[A-Z0-9-]{3,32}$/.test(code)) return bad(c, "Code must be 3–32 letters, digits or dashes.");
  if (type !== "Percentage" && type !== "FixedPhp") return bad(c, "DiscountType must be Percentage or FixedPhp.");
  if (value == null || value <= 0 || (type === "Percentage" && value > 100) || value > 1_000_000) return bad(c, "Discount must be positive (and at most 100 for a percentage).");
  if (minSpend < 0) return bad(c, "Minimum spend cannot be negative.");
  if (maxUses != null && (!Number.isInteger(maxUses) || maxUses <= 0)) return bad(c, "Max uses must be positive when set.");
  if ((startsAt && isNaN(Date.parse(startsAt))) || (endsAt && isNaN(Date.parse(endsAt)))) return bad(c, "Invalid date.");
  if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) return bad(c, "End must be after start.");
  if (await first(c.env.DB, "SELECT 1 FROM coupons WHERE code = ?", code)) return bad(c, `Coupon ${code} already exists.`, 409);
  const id = uuid();
  await c.env.DB.batch([
    stmt(c.env.DB,
      "INSERT INTO coupons (id, code, discount_type, discount_value, min_spend, max_uses, starts_at, ends_at, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
      id, code, type, value, minSpend, maxUses, startsAt ? new Date(startsAt).toISOString() : null, endsAt ? new Date(endsAt).toISOString() : null, nowIso()),
    auditStmt(c, "Coupon.Created", "Coupon", id, null, { ...b, code }),
  ]);
  return c.json({ id, code });
});

adminRoutes.patch("/marketing/coupons/:id", mk, async (c) => {
  const id = c.req.param("id");
  const active = bool((await readBody(c)).isActive);
  if (active == null) return bad(c, "isActive is required.");
  const r = await run(c.env.DB, "UPDATE coupons SET is_active = ? WHERE id = ?", active ? 1 : 0, id);
  if (!r.meta.changes) return bad(c, "Coupon not found.", 404);
  await auditStmt(c, "Coupon.ActiveChanged", "Coupon", id, null, { isActive: active }).run();
  return c.body(null, 204);
});

adminRoutes.get("/storefront/sections", mk, async (c) => {
  const rows = await all<{ key: string; title: string; visible: number }>(c.env.DB, "SELECT key, title, visible FROM sections ORDER BY sort_order");
  return c.json(rows.map((r) => ({ ...r, visible: !!r.visible })));
});

adminRoutes.put("/storefront/sections", mk, async (c) => {
  const db = c.env.DB;
  let body: unknown;
  try { body = await c.req.json(); } catch { body = null; }
  const list = Array.isArray(body) ? (body as { key?: unknown; visible?: unknown }[]) : [];
  const existing = await all<{ key: string; visible: number }>(db, "SELECT key, visible FROM sections ORDER BY sort_order");
  const keys = new Set(existing.map((e) => e.key));
  if (list.length !== existing.length || new Set(list.map((s) => s.key)).size !== list.length || list.some((s) => !keys.has(String(s.key))))
    return bad(c, "Send every storefront section exactly once.");
  await db.batch([
    ...list.map((s, i) => stmt(db, "UPDATE sections SET sort_order = ?, visible = ? WHERE key = ?", i + 1, s.visible ? 1 : 0, s.key)),
    auditStmt(c, "Storefront.SectionsSaved", "StorefrontSection", "*", existing, list),
  ]);
  return c.body(null, 204);
});

adminRoutes.get("/theme", mk, async (c) => c.json(await all(c.env.DB,
  `SELECT id, name, preset_key AS presetKey, version, status, intensity AS animationIntensity, published_at AS publishedAt, violet
   FROM themes ORDER BY version DESC LIMIT 10`)));

const INTENSITIES = ["Full", "Reduced", "Minimal"];

async function publishTheme(c: Ctx, name: string, presetKey: string | null, violet: string, intensity: string, action: string) {
  const db = c.env.DB;
  const max = await first<{ v: number | null }>(db, "SELECT MAX(version) AS v FROM themes");
  const version = (max?.v ?? 0) + 1;
  const id = uuid();
  await db.batch([
    stmt(db, "UPDATE themes SET status = 'Archived' WHERE status = 'Published'"),
    stmt(db, "INSERT INTO themes (id, name, preset_key, version, status, violet, intensity, published_at) VALUES (?,?,?,?, 'Published', ?,?,?)",
      id, name, presetKey, version, violet, intensity, nowIso()),
    auditStmt(c, action, "ThemeConfig", id, null, { version, violet, intensity }),
  ]);
  return { id, version };
}

adminRoutes.post("/theme/publish", mk, async (c) => {
  const b = await readBody(c);
  if (!isText(b.name, 80) || !isOptText(b.presetKey, 40)) return bad(c, "Theme name is required (max 80).");
  if (!isHex(b.violet)) return bad(c, "Accent colour must be #RRGGBB.");
  if (!INTENSITIES.includes(String(b.animationIntensity))) return bad(c, "Unknown animation intensity.");
  return c.json(await publishTheme(c, b.name.trim(), str(b.presetKey), b.violet, String(b.animationIntensity), "Theme.Published"));
});

adminRoutes.post("/theme/rollback", mk, async (c) => {
  const versions = await all<{ name: string; preset_key: string | null; violet: string; intensity: string }>(
    c.env.DB, "SELECT name, preset_key, violet, intensity FROM themes ORDER BY version DESC LIMIT 2");
  if (versions.length < 2) return bad(c, "There is no earlier theme version to roll back to.");
  const p = versions[1];
  return c.json(await publishTheme(c, p.name, p.preset_key, p.violet, p.intensity, "Theme.RolledBack"));
});

// ---------- Customer requests ----------

const REQUEST_STATUSES: Record<string, string[]> = {
  "trade-in": ["Submitted", "Quoted", "Accepted", "Rejected", "Completed"],
  warranty: ["Open", "Inspecting", "Approved", "Rejected", "Resolved"],
  privacy: ["Pending", "InProgress", "Completed", "Rejected"],
};

adminRoutes.get("/requests", requireRoles(ROLES.support), async (c) => {
  const db = c.env.DB;
  const [tradeIns, warrantyClaims, privacyRequests, backInStock] = await Promise.all([
    all(db, `SELECT id, customer_name AS customerName, customer_email AS customerEmail, customer_mobile AS customerMobile, device_model AS deviceModel,
                    condition_notes AS conditionNotes, estimated_php AS estimatedPhp, status, created_at AS createdAt FROM trade_ins ORDER BY created_at DESC LIMIT 100`),
    all(db, `SELECT id, order_number AS orderNumber, serial_or_imei AS serialOrImei, customer_email AS customerEmail, customer_mobile AS customerMobile,
                    issue_summary AS issueSummary, status, created_at AS createdAt FROM warranty_claims ORDER BY created_at DESC LIMIT 100`),
    all(db, `SELECT id, email, request_type AS requestType, status, notes, created_at AS createdAt, completed_at AS completedAt
             FROM privacy_requests ORDER BY created_at DESC LIMIT 100`),
    all(db, `SELECT b.id, b.email, v.sku, p.name AS product, b.created_at AS createdAt FROM back_in_stock b
             JOIN variants v ON v.id = b.variant_id JOIN products p ON p.id = v.product_id WHERE b.notified_at IS NULL ORDER BY b.created_at DESC LIMIT 100`),
  ]);
  return c.json({ statuses: REQUEST_STATUSES, tradeIns, warrantyClaims, privacyRequests, backInStock });
});

adminRoutes.patch("/requests/:type/:id", requireRoles(ROLES.support), async (c) => {
  const db = c.env.DB;
  const type = c.req.param("type");
  const id = c.req.param("id");
  const allowed = REQUEST_STATUSES[type];
  if (!allowed) return bad(c, "Unknown request type.", 404);
  const b = await readBody(c);
  const status = String(b.status ?? "");
  if (!allowed.includes(status)) return bad(c, `Status must be one of: ${allowed.join(", ")}.`);
  const estimate = num(b.estimatedPhp);
  const table = type === "trade-in" ? "trade_ins" : type === "warranty" ? "warranty_claims" : "privacy_requests";
  const before = await first<{ status: string }>(db, `SELECT status FROM ${table} WHERE id = ?`, id);
  if (!before) return bad(c, "Request not found.", 404);
  const update =
    type === "trade-in"
      ? stmt(db, "UPDATE trade_ins SET status = ?, estimated_php = COALESCE(?, estimated_php) WHERE id = ?", status, estimate && estimate > 0 ? estimate : null, id)
      : type === "warranty"
        ? stmt(db, "UPDATE warranty_claims SET status = ? WHERE id = ?", status, id)
        : stmt(db, "UPDATE privacy_requests SET status = ?, processed_by = ?, completed_at = ? WHERE id = ?",
            status, c.get("user")!.id, status === "Completed" || status === "Rejected" ? nowIso() : null, id);
  await db.batch([update, auditStmt(c, "Request.StatusChanged", type, id, before, { status, estimatedPhp: estimate })]);
  return c.body(null, 204);
});

// ---------- Staff ----------

const staffOnly = requireRoles(ROLES.staff);

adminRoutes.get("/staff", staffOnly, async (c) => {
  const rows = await all<{ id: string; email: string; fullName: string; is_active: number; totp_enabled: number; lastLoginAt: string | null; role: string }>(
    c.env.DB,
    `SELECT id, email, full_name AS fullName, is_active, totp_enabled, last_login_at AS lastLoginAt, role FROM users
     WHERE role IN (${ADMIN_ROLES.map(() => "?").join(",")}) ORDER BY email`,
    ...ADMIN_ROLES
  );
  return c.json({
    roles: ADMIN_ROLES,
    staff: rows.map(({ is_active, totp_enabled, role, ...r }) => ({ ...r, isActive: !!is_active, twoFactorEnabled: !!totp_enabled, roles: [role] })),
  });
});

adminRoutes.post("/staff", staffOnly, async (c) => {
  const b = await readBody(c);
  const email = trimmed(b.email) ?? "";
  const password = str(b.password) ?? "";
  if (!isEmail(email)) return bad(c, "A valid email address is required.");
  if (!isText(b.fullName, 120)) return bad(c, "Full name is required (max 120 characters).");
  if (password.length < MIN_PASSWORD || password.length > MAX_PASSWORD) return bad(c, `Password must be ${MIN_PASSWORD}-${MAX_PASSWORD} characters.`);
  if (!ADMIN_ROLES.includes(String(b.role))) return bad(c, "Unknown role.");
  if (await first(c.env.DB, "SELECT 1 FROM users WHERE email_norm = ?", email.toUpperCase())) return bad(c, "An account with this email already exists.", 409);
  const id = uuid();
  await c.env.DB.batch([
    stmt(c.env.DB, "INSERT INTO users (id, email, email_norm, full_name, password_hash, role, created_at) VALUES (?,?,?,?,?,?,?)",
      id, email, email.toUpperCase(), b.fullName.trim(), await hashPassword(password), b.role, nowIso()),
    auditStmt(c, "Staff.Created", "User", id, null, { email, role: b.role }),
  ]);
  return c.json({ id });
});

adminRoutes.patch("/staff/:id", staffOnly, async (c) => {
  const db = c.env.DB;
  const id = c.req.param("id");
  const b = await readBody(c);
  const active = bool(b.isActive);
  const role = str(b.role);
  if (id === c.get("user")!.id && (active === false || (role != null && role !== "SuperAdmin")))
    return bad(c, "You cannot deactivate or demote your own account.");
  if (role != null && !ADMIN_ROLES.includes(role)) return bad(c, "Unknown role.");
  const u = await first<{ is_active: number; role: string }>(db, "SELECT is_active, role FROM users WHERE id = ?", id);
  if (!u) return bad(c, "Staff member not found.", 404);
  const statements = [auditStmt(c, "Staff.Updated", "User", id, u, b)];
  if (active != null) {
    statements.push(stmt(db, "UPDATE users SET is_active = ?, updated_at = ? WHERE id = ?", active ? 1 : 0, nowIso(), id));
    if (!active) statements.push(stmt(db, "UPDATE refresh_tokens SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL", nowIso(), id));
  }
  if (role != null) statements.push(stmt(db, "UPDATE users SET role = ?, updated_at = ? WHERE id = ?", role, nowIso(), id));
  await db.batch(statements);
  return c.body(null, 204);
});
