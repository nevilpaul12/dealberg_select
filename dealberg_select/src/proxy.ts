// Proxy (called "middleware" before Next.js 16) runs BEFORE a page renders.
// An optimistic check only: no valid refresh token → back to the home page with the login modal.
// It also renews an expired access token, so pages keep working for the 7-day session.
// Shopping pages are open to guests, but show a signed-in person their own prices, so their token
// is renewed there as well.
// The real check (is this user still active?) happens in src/server/auth/guards.ts.
import { NextResponse, type NextRequest } from "next/server";

import {
  ACCESS_COOKIE,
  ACCESS_TTL_SECONDS,
  LEGACY_SESSION_COOKIE,
  REFRESH_COOKIE,
  signAccessToken,
  verifyAccessToken,
  verifyRefreshToken,
} from "@/server/auth/jwt";

const PROTECTED = ["/account", "/catalogs", "/orders", "/checkout", "/organisation"];
const needsLogin = (path: string) => PROTECTED.some((p) => path === p || path.startsWith(`${p}/`));

export async function proxy(req: NextRequest) {
  const refresh = await verifyRefreshToken(req.cookies.get(REFRESH_COOKIE)?.value);
  if (!refresh) {
    if (!needsLogin(req.nextUrl.pathname)) return NextResponse.next();
    const url = req.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    url.searchParams.set("login", "1");
    url.searchParams.set("next", req.nextUrl.pathname + req.nextUrl.search);
    const res = NextResponse.redirect(url);
    res.cookies.delete(ACCESS_COOKIE);
    res.cookies.delete(REFRESH_COOKIE);
    res.cookies.delete(LEGACY_SESSION_COOKIE);
    return res;
  }

  const access = await verifyAccessToken(req.cookies.get(ACCESS_COOKIE)?.value);
  if (access && access.sub === refresh.sub) return NextResponse.next();

  const newAccessToken = await signAccessToken({ sub: refresh.sub, role: refresh.role });
  const cookieHeader = [
    ...req.cookies
      .getAll()
      .filter((c) => c.name !== ACCESS_COOKIE)
      .map((c) => `${c.name}=${c.value}`),
    `${ACCESS_COOKIE}=${newAccessToken}`,
  ].join("; ");

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("cookie", cookieHeader);

  const res = NextResponse.next({ request: { headers: requestHeaders } });
  res.cookies.set(ACCESS_COOKIE, newAccessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ACCESS_TTL_SECONDS,
  });
  return res;
}

export const config = {
  matcher: [
    // Sign-in required (keep in step with PROTECTED)
    "/account/:path*",
    "/catalogs/:path*",
    "/orders/:path*",
    "/checkout/:path*",
    "/organisation/:path*",
    // Open to guests
    "/",
    "/shop/:path*",
    "/product/:path*",
    "/brand/:path*",
    "/api/catalog/:path*",
  ],
};
