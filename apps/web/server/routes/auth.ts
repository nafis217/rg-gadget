import { Hono } from "hono";
import { getCookie } from "hono/cookie";
import type { AppEnv } from "../types";
import { ROLES, REFRESH_COOKIE, clearSession, issueSession, requireRoles } from "../auth";
import {
  DUMMY_HASH, MAX_PASSWORD, MIN_PASSWORD, generateTotpSecret, hashPassword, sha256Hex, verifyPassword, verifyTotp,
} from "../security";
import { bad, clientIp, first, isEmail, isText, nowIso, readBody, run, stmt, str, uuid } from "../util";

interface UserRow {
  id: string;
  email: string;
  full_name: string;
  role: string;
  password_hash: string;
  is_active: number;
  totp_secret: string | null;
  totp_enabled: number;
}

const MAX_FAILURES = 10;
const FAILURE_WINDOW_MIN = 15;

const authResponse = (u: UserRow, requiresTwoFactor = false) => ({
  userId: u.id,
  email: u.email,
  fullName: u.full_name,
  roles: requiresTwoFactor ? [] : [u.role],
  requiresTwoFactor,
});

export const authRoutes = new Hono<AppEnv>();

authRoutes.post("/login", async (c) => {
  const b = await readBody(c);
  const email = str(b.email)?.trim() ?? "";
  const password = str(b.password) ?? "";
  const totp = str(b.totpCode)?.trim() ?? "";
  const norm = email.toUpperCase();
  const db = c.env.DB;

  const since = new Date(Date.now() - FAILURE_WINDOW_MIN * 60_000).toISOString();
  const failures = await first<{ n: number }>(db, "SELECT COUNT(*) AS n FROM login_failures WHERE key = ? AND created_at >= ?", norm, since);
  if ((failures?.n ?? 0) >= MAX_FAILURES) return bad(c, "Too many sign-in attempts. Please wait 15 minutes and try again.", 429);

  const user = await first<UserRow>(db, "SELECT * FROM users WHERE email_norm = ? AND is_active = 1", norm);
  const ok = await verifyPassword(password, user?.password_hash ?? DUMMY_HASH);
  const fail = async (message: string) => {
    await db.batch([
      stmt(db, "INSERT INTO login_failures (key, created_at) VALUES (?, ?)", norm, nowIso()),
      stmt(db, "DELETE FROM login_failures WHERE created_at < ?", new Date(Date.now() - 86_400_000).toISOString()),
    ]);
    return bad(c, message, 401);
  };
  if (!user || !ok) return fail("Invalid email or password.");

  if (user.totp_enabled) {
    if (!totp) return c.json(authResponse(user, true));
    if (!user.totp_secret || !(await verifyTotp(user.totp_secret, totp))) return fail("Invalid 2FA verification code.");
  }

  await issueSession(c, user);
  await db.batch([
    stmt(db, "UPDATE users SET last_login_at = ? WHERE id = ?", nowIso(), user.id),
    stmt(
      db,
      "INSERT INTO audit_logs (id, actor_id, actor_email, action, entity_type, entity_id, ip, created_at) VALUES (?,?,?,?,?,?,?,?)",
      uuid(), user.id, user.email, "Auth.Login", "User", user.id, clientIp(c), nowIso()
    ),
  ]);
  return c.json(authResponse(user));
});

authRoutes.post("/register", async (c) => {
  const b = await readBody(c);
  const email = str(b.email)?.trim() ?? "";
  const password = str(b.password) ?? "";
  if (!isEmail(email)) return bad(c, "A valid email address is required.");
  if (password.length < MIN_PASSWORD || password.length > MAX_PASSWORD)
    return bad(c, `Password must be ${MIN_PASSWORD}-${MAX_PASSWORD} characters.`);
  if (!isText(b.fullName, 120)) return bad(c, "Full name is required (max 120 characters).");

  const norm = email.toUpperCase();
  if (await first(c.env.DB, "SELECT 1 FROM users WHERE email_norm = ?", norm)) return bad(c, "An account with this email already exists.", 409);

  const user: UserRow = {
    id: uuid(), email, full_name: b.fullName.trim(), role: "Customer",
    password_hash: await hashPassword(password), is_active: 1, totp_secret: null, totp_enabled: 0,
  };
  await run(
    c.env.DB,
    "INSERT INTO users (id, email, email_norm, full_name, mobile, password_hash, role, created_at) VALUES (?,?,?,?,?,?,?,?)",
    user.id, email, norm, user.full_name, str(b.mobileNumber), user.password_hash, user.role, nowIso()
  );
  await issueSession(c, user);
  return c.json(authResponse(user));
});

authRoutes.post("/refresh", async (c) => {
  const raw = getCookie(c, REFRESH_COOKIE);
  if (!raw) return bad(c, "Please sign in.", 401);
  const db = c.env.DB;
  const token = await first<{ id: string; user_id: string; expires_at: string; revoked_at: string | null; replaced_by: string | null }>(
    db, "SELECT id, user_id, expires_at, revoked_at, replaced_by FROM refresh_tokens WHERE token_hash = ?", await sha256Hex(raw)
  );
  if (!token) return bad(c, "Please sign in.", 401);

  // A rotated-out token presented again means it was stolen or replayed: end every session for that user.
  if (token.revoked_at && token.replaced_by) {
    await run(db, "UPDATE refresh_tokens SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL", nowIso(), token.user_id);
    clearSession(c);
    return bad(c, "Please sign in.", 401);
  }
  const user = await first<UserRow>(db, "SELECT * FROM users WHERE id = ? AND is_active = 1", token.user_id);
  if (token.revoked_at || token.expires_at < nowIso() || !user) return bad(c, "Please sign in.", 401);

  await issueSession(c, user, token.id);
  return c.json(authResponse(user));
});

authRoutes.post("/logout", async (c) => {
  const raw = getCookie(c, REFRESH_COOKIE);
  if (raw) await run(c.env.DB, "UPDATE refresh_tokens SET revoked_at = ? WHERE token_hash = ?", nowIso(), await sha256Hex(raw));
  clearSession(c);
  return c.body(null, 204);
});

authRoutes.get("/me", requireRoles(), (c) => {
  const u = c.get("user")!;
  return c.json({ userId: u.id, email: u.email, fullName: u.fullName, roles: [u.role] });
});

/** Step 1: store a pending secret. 2FA turns on only after /2fa/confirm proves the authenticator works. */
authRoutes.post("/2fa/setup", requireRoles(ROLES.admin), async (c) => {
  const u = c.get("user")!;
  const row = await first<{ totp_enabled: number }>(c.env.DB, "SELECT totp_enabled FROM users WHERE id = ?", u.id);
  if (!row) return bad(c, "Account not found.", 404);
  if (row.totp_enabled) return bad(c, "Two-factor authentication is already enabled.", 409);
  const secret = generateTotpSecret();
  await run(c.env.DB, "UPDATE users SET totp_secret = ? WHERE id = ?", secret, u.id);
  const label = encodeURIComponent(`RGGadget:${u.email}`);
  return c.json({ secret, otpAuthUri: `otpauth://totp/${label}?secret=${secret}&issuer=RGGadget` });
});

authRoutes.post("/2fa/confirm", requireRoles(ROLES.admin), async (c) => {
  const u = c.get("user")!;
  const b = await readBody(c);
  const row = await first<{ totp_enabled: number; totp_secret: string | null }>(c.env.DB, "SELECT totp_enabled, totp_secret FROM users WHERE id = ?", u.id);
  if (!row) return bad(c, "Account not found.", 404);
  if (row.totp_enabled) return bad(c, "Two-factor authentication is already enabled.", 409);
  if (!row.totp_secret || !(await verifyTotp(row.totp_secret, str(b.code) ?? ""))) return bad(c, "Invalid verification code.");
  await run(c.env.DB, "UPDATE users SET totp_enabled = 1, updated_at = ? WHERE id = ?", nowIso(), u.id);
  return c.body(null, 204);
});
