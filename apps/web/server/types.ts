/**
 * Minimal Cloudflare binding types (kept local instead of @cloudflare/workers-types, whose globals
 * clash with the DOM lib the Next.js app is type-checked against).
 */
export interface D1Result<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
  meta: { changes: number; last_row_id: number };
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}

export interface D1Database {
  prepare(sql: string): D1PreparedStatement;
  batch(statements: D1PreparedStatement[]): Promise<D1Result[]>;
}

export interface KVNamespace {
  getWithMetadata<M = unknown>(key: string, type: "arrayBuffer"): Promise<{ value: ArrayBuffer | null; metadata: M | null }>;
  put(key: string, value: ArrayBuffer, options?: { metadata?: unknown }): Promise<void>;
}

export interface Env {
  DB: D1Database;
  UPLOADS: KVNamespace;
  /** HMAC key for access tokens; at least 32 characters. Set with `wrangler pages secret put JWT_SECRET`. */
  JWT_SECRET?: string;
  /** "true" to offer GCash/Maya/cards (sandbox adapters only). Default: COD and bank transfer only. */
  ONLINE_PAYMENTS_ENABLED?: string;
  /** Comma-separated origins allowed to call the API cross-origin with cookies (local `next dev` only). */
  ALLOWED_ORIGINS?: string;
}

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
}

export type AppEnv = { Bindings: Env; Variables: { user?: SessionUser } };
