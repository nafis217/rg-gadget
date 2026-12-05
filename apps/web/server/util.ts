import type { Context } from "hono";
import type { AppEnv, D1Database, D1PreparedStatement } from "./types";
import { isValidPhMobile, normalizePhMobile } from "../src/lib/phone";

export { isValidPhMobile, normalizePhMobile };

export type Ctx = Context<AppEnv>;
export type Body = Record<string, unknown>;

export const nowIso = () => new Date().toISOString();
export const uuid = () => crypto.randomUUID();
export const round2 = (n: number) => Math.round(n * 100) / 100;
export const daysAgoIso = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

export const bad = (c: Ctx, message: string, status: 400 | 401 | 403 | 404 | 409 | 429 = 400) => c.json({ message }, status);

/** Parses a JSON object body; anything else becomes an empty object (and fails validation). */
export async function readBody(c: Ctx): Promise<Body> {
  try {
    const b = await c.req.json();
    return b && typeof b === "object" && !Array.isArray(b) ? (b as Body) : {};
  } catch {
    return {};
  }
}

export const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
export const trimmed = (v: unknown): string | null => (typeof v === "string" ? v.trim() : null);
export const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
export const bool = (v: unknown): boolean | null => (typeof v === "boolean" ? v : null);

export const isText = (v: unknown, max: number): v is string => typeof v === "string" && v.trim().length > 0 && v.trim().length <= max;
export const isOptText = (v: unknown, max: number) => v == null || (typeof v === "string" && v.trim().length <= max);
export const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9A-Fa-f]{6}$/.test(v);
export const isEmail = (v: unknown): v is string =>
  typeof v === "string" && v.trim().length <= 254 && /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]+$/.test(v.trim());

export const slugify = (v: string) => v.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** D1 rejects `undefined` bindings. */
const clean = (values: unknown[]) => values.map((v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v));

export const stmt = (db: D1Database, sql: string, ...values: unknown[]): D1PreparedStatement => db.prepare(sql).bind(...clean(values));

export async function all<T>(db: D1Database, sql: string, ...values: unknown[]): Promise<T[]> {
  return (await stmt(db, sql, ...values).all<T>()).results;
}

export function first<T>(db: D1Database, sql: string, ...values: unknown[]): Promise<T | null> {
  return stmt(db, sql, ...values).first<T>();
}

export function run(db: D1Database, sql: string, ...values: unknown[]) {
  return stmt(db, sql, ...values).run();
}

// ---------- Store settings (value column holds JSON) ----------

export const SETTING = {
  LegalName: "Business.LegalName",
  DtiNumber: "Business.DtiNumber",
  StoreAddress: "Business.StoreAddress",
  Phone: "Business.Phone",
  Email: "Business.Email",
  WarrantyTerms: "Business.WarrantyTerms",
  BankTransferInstructions: "Payments.BankTransferInstructions",
  CodMaxPhp: "Payments.CodMaxPhp",
  FreeShippingThresholdPhp: "Shipping.FreeThresholdPhp",
  SpinWheelEnabled: "Marketing.SpinWheelEnabled",
  RecentOrderToastEnabled: "Marketing.RecentOrderToastEnabled",
} as const;

export async function getSettings(db: D1Database): Promise<Map<string, unknown>> {
  const rows = await all<{ key: string; value: string }>(db, "SELECT key, value FROM settings");
  const map = new Map<string, unknown>();
  for (const r of rows) {
    try {
      map.set(r.key, JSON.parse(r.value));
    } catch {
      /* ignore malformed */
    }
  }
  return map;
}

export const settingText = (s: Map<string, unknown>, key: string) => (typeof s.get(key) === "string" ? (s.get(key) as string) : "");
export const settingNum = (s: Map<string, unknown>, key: string, fallback: number) =>
  typeof s.get(key) === "number" ? (s.get(key) as number) : fallback;
export const settingBool = (s: Map<string, unknown>, key: string, fallback = false) =>
  typeof s.get(key) === "boolean" ? (s.get(key) as boolean) : fallback;

export const putSetting = (db: D1Database, key: string, value: unknown) =>
  stmt(
    db,
    "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
    key,
    JSON.stringify(value),
    nowIso()
  );

export const onlinePaymentsEnabled = (c: Ctx) => c.env.ONLINE_PAYMENTS_ENABLED === "true";

export const clientIp = (c: Ctx) => c.req.header("cf-connecting-ip") ?? null;

/** Audit-log statement for the signed-in staff member (add it to the same batch as the change). */
export function auditStmt(c: Ctx, action: string, entityType: string, entityId: string, before: unknown, after: unknown) {
  const u = c.get("user");
  return stmt(
    c.env.DB,
    "INSERT INTO audit_logs (id, actor_id, actor_email, action, entity_type, entity_id, before_json, after_json, ip, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
    uuid(),
    u?.id,
    u?.email,
    action,
    entityType,
    entityId,
    before == null ? null : JSON.stringify(before),
    after == null ? null : JSON.stringify(after),
    clientIp(c),
    nowIso()
  );
}

export const ORDER_STATUSES = ["Pending", "Paid", "Packing", "Shipped", "Delivered", "Cancelled", "Returned"];
export const PUBLISH_STATUSES = ["Draft", "Scheduled", "Published", "Archived"];
export const CONDITIONS = ["BrandNew", "OpenBox", "PreOwned"];
export const NCR_REGION_CODE = "130000000";
