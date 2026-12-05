import { NextResponse, type NextRequest } from "next/server";

/**
 * Admin route guard (Next.js 16 "proxy", formerly middleware).
 *
 * Sends visitors without a session cookie to /admin/login before any admin page renders.
 * This is a fast first gate only: the cookies are httpOnly JWTs that only the API can verify,
 * so the admin layout also confirms the session and role with /auth/me, and every admin API
 * endpoint enforces its own role policy.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname === "/admin/login") return NextResponse.next();

  const hasSession = request.cookies.has("rg_access") || request.cookies.has("rg_refresh");
  if (hasSession) return NextResponse.next();

  const loginUrl = new URL("/admin/login", request.url);
  loginUrl.searchParams.set("next", pathname + search);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
