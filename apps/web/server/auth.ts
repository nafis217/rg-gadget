import type { MiddlewareHandler } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { sign, verify } from "hono/jwt";
import type { AppEnv } from "./types";
import { type Ctx, nowIso, stmt, uuid } from "./util";
import { randomToken, sha256Hex } from "./security";

export const ACCESS_COOKIE = "rg_access";
export const REFRESH_COOKIE = "rg_refresh";
const ACCESS_MINUTES = 15;
const REFRESH_DAYS = 14;

/** Admin roles and which of them may use each back-office area (mirrors src/lib/admin-api.ts). */
export const ADMIN_ROLES = ["SuperAdmin", "Manager", "Inventory", "OrderStaff", "Support", "Marketing"];
export const ROLES = {
  admin: ADMIN_ROLES,
  catalog: ["SuperAdmin", "Manager", "Inventory"],
  inventory: ["SuperAdmin", "Manager", "Inventory"],
  orders: ["SuperAdmin", "Manager", "OrderStaff"],
  marketing: ["SuperAdmin", "Manager", "Marketing"],
  support: ["SuperAdmin", "Manager", "Support"],
  settings: ["SuperAdmin", "Manager"],
  staff: ["SuperAdmin"],
};

function jwtSecret(c: Ctx): string {
  const s = c.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error("JWT_SECRET is missing or shorter than 32 characters.");
  return s;
}

const cookieBase = (c: Ctx) => ({
  httpOnly: true,
  secure: new URL(c.req.url).protocol === "https:",
  sameSite: "Lax" as const,
  path: "/",
});

interface DbUser {
  id: string;
  email: string;
  full_name: string;
  role: string;
}

/** Issues a 15-minute access JWT and a rotating 14-day refresh token, both as httpOnly cookies. */
export async function issueSession(c: Ctx, user: DbUser, replacedTokenId?: string) {
  const exp = Math.floor(Date.now() / 1000) + ACCESS_MINUTES * 60;
  const access = await sign({ sub: user.id, email: user.email, name: user.full_name, role: user.role, exp }, jwtSecret(c), "HS256");
  const raw = randomToken();
  const id = uuid();
  const expires = new Date(Date.now() + REFRESH_DAYS * 86_400_000);
  const statements = [
    stmt(
      c.env.DB,
      "INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at, created_at) VALUES (?,?,?,?,?)",
      id,
      user.id,
      await sha256Hex(raw),
      expires.toISOString(),
      nowIso()
    ),
  ];
  if (replacedTokenId)
    statements.push(stmt(c.env.DB, "UPDATE refresh_tokens SET revoked_at = ?, replaced_by = ? WHERE id = ?", nowIso(), id, replacedTokenId));
  await c.env.DB.batch(statements);

  setCookie(c, ACCESS_COOKIE, access, { ...cookieBase(c), maxAge: ACCESS_MINUTES * 60 });
  setCookie(c, REFRESH_COOKIE, raw, { ...cookieBase(c), expires });
}

export function clearSession(c: Ctx) {
  deleteCookie(c, ACCESS_COOKIE, cookieBase(c));
  deleteCookie(c, REFRESH_COOKIE, cookieBase(c));
}

/** Reads the access cookie (if any) into c.get("user"). Never rejects on its own. */
export const loadUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  const token = getCookie(c, ACCESS_COOKIE);
  if (token) {
    try {
      const p = await verify(token, jwtSecret(c), "HS256");
      if (typeof p.sub === "string" && typeof p.role === "string")
        c.set("user", { id: p.sub, email: String(p.email ?? ""), fullName: String(p.name ?? ""), role: p.role });
    } catch {
      /* expired or invalid: treated as signed out; the client refreshes */
    }
  }
  await next();
};

/** 401 when signed out; 403 unless the user has one of `roles` (any signed-in user when empty). */
export const requireRoles =
  (roles: string[] = []): MiddlewareHandler<AppEnv> =>
  async (c, next) => {
    const user = c.get("user");
    if (!user) return c.json({ message: "Please sign in." }, 401);
    if (roles.length && !roles.includes(user.role)) return c.json({ message: "You don't have permission to do that." }, 403);
    await next();
  };
