/**
 * Browser client for the RG Gadget API.
 *
 * Auth uses the API's httpOnly cookies (rg_access / rg_refresh), so every request is sent with
 * credentials. When an access token has expired (401) the client refreshes once and retries.
 */

export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface RequestOptions {
  method?: Method;
  body?: unknown;
  headers?: Record<string, string>;
  /** Skip the refresh-and-retry on 401 (used by the auth endpoints themselves). */
  noRefresh?: boolean;
  signal?: AbortSignal;
}

let refreshInFlight: Promise<boolean> | null = null;

/** Exchanges the refresh cookie for a new access cookie. Concurrent callers share one request. */
export function refreshSession(): Promise<boolean> {
  refreshInFlight ??= fetch(`${API_BASE_URL}/auth/refresh`, { method: "POST", credentials: "include" })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => {
      refreshInFlight = null;
    });
  return refreshInFlight;
}

async function send(path: string, opts: RequestOptions): Promise<Response> {
  const isForm = typeof FormData !== "undefined" && opts.body instanceof FormData;
  return fetch(`${API_BASE_URL}${path}`, {
    method: opts.method ?? (opts.body === undefined ? "GET" : "POST"),
    credentials: "include",
    signal: opts.signal,
    headers: {
      Accept: "application/json",
      ...(opts.body !== undefined && !isForm ? { "Content-Type": "application/json" } : {}),
      ...opts.headers,
    },
    body: opts.body === undefined ? undefined : isForm ? (opts.body as FormData) : JSON.stringify(opts.body),
  });
}

async function errorMessage(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data?.message === "string") return data.message;
    // ASP.NET validation problem details: { errors: { Field: ["msg"] } }
    if (data?.errors && typeof data.errors === "object") {
      const first = Object.values(data.errors as Record<string, string[]>)[0];
      if (Array.isArray(first) && first[0]) return first[0];
    }
    if (typeof data?.title === "string") return data.title;
  } catch {
    /* not JSON */
  }
  if (res.status === 429) return "Too many requests. Please wait a minute and try again.";
  if (res.status === 403) return "You don't have permission to do that.";
  return `Request failed (${res.status}).`;
}

export async function apiFetch<T = unknown>(path: string, opts: RequestOptions = {}): Promise<T> {
  let res: Response;
  try {
    res = await send(path, opts);
    if (res.status === 401 && !opts.noRefresh && (await refreshSession())) {
      res = await send(path, opts);
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new ApiError(0, "Can't reach the RG Gadget server. Check your connection and try again.");
  }

  if (!res.ok) throw new ApiError(res.status, await errorMessage(res));
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/** Turns any thrown value into a message suitable for showing to the user. */
export function messageOf(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return "Something went wrong.";
}
