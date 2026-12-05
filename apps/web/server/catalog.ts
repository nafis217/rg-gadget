/** Catalogue reads and checkout pricing shared by the public and admin routes. */
import type { D1Database } from "./types";
import { SETTING, all, first, getSettings, nowIso, round2, settingNum } from "./util";

export interface ProductRow {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  category_slug: string;
  brand_slug: string;
  condition: string;
  publish_status: string;
  is_pre_order: number;
  pre_order_eta: string | null;
  is_dji_drone: number;
  whats_in_box: string;
  specs: string;
  image_url: string | null;
  created_at: string;
  category_name: string;
  zone_theme: string;
  brand_name: string;
}

export interface VariantRow {
  id: string;
  product_id: string;
  sku: string;
  title: string;
  color_name: string | null;
  color_hex: string | null;
  backdrop_hex: string | null;
  storage: string | null;
  ram: string | null;
  price: number;
  compare_at: number | null;
  is_active: number;
  is_default: number;
  on_hand: number;
  reserved: number;
  reorder_level: number;
}

interface FlashRow {
  variant_id: string;
  sale_price: number;
  cap: number | null;
  sold: number;
  ends_at: string;
}

const parseArray = <T>(json: string): T[] => {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

/** Flash-sale lines running right now, keyed by variant. */
export async function activeFlash(db: D1Database): Promise<Map<string, FlashRow>> {
  const now = nowIso();
  const rows = await all<FlashRow>(db, "SELECT variant_id, sale_price, cap, sold, ends_at FROM flash_items WHERE starts_at <= ? AND ends_at >= ?", now, now);
  return new Map(rows.map((r) => [r.variant_id, r]));
}

/** Published products in the storefront's Product shape, with live stock and flash pricing. */
export async function storefrontProducts(db: D1Database) {
  const [products, variants, flash] = await Promise.all([
    all<ProductRow>(
      db,
      `SELECT p.*, c.name AS category_name, c.zone_theme, b.name AS brand_name
       FROM products p JOIN categories c ON c.slug = p.category_slug JOIN brands b ON b.slug = p.brand_slug
       WHERE p.publish_status = 'Published' ORDER BY p.created_at DESC`
    ),
    all<VariantRow>(db, "SELECT * FROM variants WHERE is_active = 1 ORDER BY is_default DESC, price ASC"),
    activeFlash(db),
  ]);

  const byProduct = new Map<string, VariantRow[]>();
  for (const v of variants) byProduct.set(v.product_id, [...(byProduct.get(v.product_id) ?? []), v]);

  return products
    .map((p) => {
      const vs = byProduct.get(p.id) ?? [];
      const flashLine = vs.map((v) => flash.get(v.id)).find((f) => f && (f.cap == null || f.sold < f.cap));
      return {
        id: p.id,
        name: p.name,
        slug: p.slug,
        tagline: p.tagline ?? "",
        description: p.description ?? "",
        categorySlug: p.category_slug,
        categoryName: p.category_name,
        zoneTheme: p.zone_theme,
        brandSlug: p.brand_slug,
        brandName: p.brand_name,
        condition: p.condition,
        isPreOrder: !!p.is_pre_order,
        preOrderEta: p.pre_order_eta,
        isDjiDrone: !!p.is_dji_drone,
        isFlashDeal: !!flashLine,
        flashEndsAt: flashLine?.ends_at ?? null,
        flashSold: flashLine?.sold ?? null,
        flashCap: flashLine?.cap ?? null,
        whatsInTheBox: parseArray<string>(p.whats_in_box),
        specs: parseArray<{ group: string; key: string; value: string }>(p.specs),
        imageLabel: p.name,
        imageUrl: p.image_url,
        variants: vs.map((v) => {
          const f = flash.get(v.id);
          const onSale = f && (f.cap == null || f.sold < f.cap) && f.sale_price < v.price;
          return {
            id: v.id,
            sku: v.sku,
            title: v.title,
            colorName: v.color_name ?? "",
            colorHex: v.color_hex ?? "#9B9A96",
            backdropHex: v.backdrop_hex ?? "#5B3DF5",
            storage: v.storage,
            ram: v.ram,
            pricePhp: onSale ? f.sale_price : v.price,
            // While discounted, "was" shows the higher of the list and compare-at prices.
            compareAtPhp: onSale ? Math.max(v.price, v.compare_at ?? 0) : v.compare_at,
            stock: Math.max(0, v.on_hand - v.reserved),
          };
        }),
      };
    })
    .filter((p) => p.variants.length > 0);
}

export const MAX_LINES = 30;
export const MAX_QTY = 20;

export class CheckoutError extends Error {}

export interface QuoteLine {
  variantId: string;
  productName: string;
  variantTitle: string;
  sku: string;
  quantity: number;
  unitPricePhp: number;
  lineTotalPhp: number;
}

export interface Quote {
  items: QuoteLine[];
  subtotalPhp: number;
  discountPhp: number;
  shippingFeePhp: number;
  taxPhp: number;
  totalPhp: number;
  appliedCouponCode: string | null;
}

/** Authoritative cart pricing: live prices, flash sales, coupon rules and shipping. */
export async function priceCart(db: D1Database, rawItems: unknown, courier: string, couponCode: string | null): Promise<Quote> {
  const items = (Array.isArray(rawItems) ? rawItems : [])
    .map((i) => ({ variantId: String((i as { variantId?: unknown })?.variantId ?? ""), quantity: Number((i as { quantity?: unknown })?.quantity) }))
    .filter((i) => Number.isInteger(i.quantity) && i.quantity > 0);
  if (items.length === 0) throw new CheckoutError("Cart cannot be empty.");
  if (items.length > MAX_LINES || items.some((i) => i.quantity > MAX_QTY))
    throw new CheckoutError(`Orders are limited to ${MAX_LINES} lines of up to ${MAX_QTY} units each.`);

  const ids = [...new Set(items.map((i) => i.variantId))];
  const placeholders = ids.map(() => "?").join(",");
  const variants = await all<VariantRow & { product_name: string }>(
    db,
    `SELECT v.*, p.name AS product_name FROM variants v JOIN products p ON p.id = v.product_id
     WHERE v.id IN (${placeholders}) AND v.is_active = 1 AND p.publish_status = 'Published'`,
    ...ids
  );
  const byId = new Map(variants.map((v) => [v.id, v]));
  const flash = await activeFlash(db);

  let subtotal = 0;
  const lines: QuoteLine[] = items.map((req) => {
    const v = byId.get(req.variantId);
    if (!v) throw new CheckoutError("An item in your cart is no longer available. Please remove it and try again.");
    const f = flash.get(v.id);
    const unit = f && (f.cap == null || f.sold + req.quantity <= f.cap) ? Math.min(v.price, f.sale_price) : v.price;
    const line = round2(unit * req.quantity);
    subtotal += line;
    return { variantId: v.id, productName: v.product_name, variantTitle: v.title, sku: v.sku, quantity: req.quantity, unitPricePhp: unit, lineTotalPhp: line };
  });
  subtotal = round2(subtotal);

  let discount = 0;
  let applied: string | null = null;
  const code = couponCode?.trim().toUpperCase();
  if (code) {
    const now = nowIso();
    const coupon = await first<{ code: string; discount_type: string; discount_value: number; min_spend: number; max_uses: number | null; used_count: number; starts_at: string | null; ends_at: string | null }>(
      db, "SELECT * FROM coupons WHERE code = ? AND is_active = 1", code
    );
    if (
      coupon &&
      (!coupon.starts_at || coupon.starts_at <= now) &&
      (!coupon.ends_at || coupon.ends_at >= now) &&
      (coupon.max_uses == null || coupon.used_count < coupon.max_uses) &&
      subtotal >= coupon.min_spend
    ) {
      discount = coupon.discount_type === "Percentage" ? round2(subtotal * (coupon.discount_value / 100)) : Math.min(subtotal, coupon.discount_value);
      applied = coupon.code;
    }
  }

  const settings = await getSettings(db);
  const freeThreshold = settingNum(settings, SETTING.FreeShippingThresholdPhp, 5000);
  const net = Math.max(0, round2(subtotal - discount));
  const shipping = courier === "StorePickup" ? 0 : courier === "SameDayMetroManila" ? 180 : net >= freeThreshold ? 0 : 120;

  return {
    items: lines,
    subtotalPhp: subtotal,
    discountPhp: discount,
    shippingFeePhp: shipping,
    taxPhp: round2((net * 12) / 112),
    totalPhp: round2(net + shipping),
    appliedCouponCode: applied,
  };
}
