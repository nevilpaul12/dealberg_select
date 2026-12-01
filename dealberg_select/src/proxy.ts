// Proxy (called "middleware" before Next.js 16) runs BEFORE a page renders.
// Currently checks the dummy login cookie; the 15m/7d dual-token check is commented out below.
import { NextResponse, type NextRequest } from "next/server";

import { DUMMY_SESSION_COOKIE } from "@/server/auth/jwt";

export async function proxy(req: NextRequest) {
  if (req.cookies.get(DUMMY_SESSION_COOKIE)?.value) return NextResponse.next();

  const url = req.nextUrl.clone();
  url.pathname = "/";
  url.search = "";
  url.searchParams.set("login", "1");
  url.searchParams.set("next", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.redirect(url);
}

/*
import {
  ACCESS_COOKIE,
  ACCESS_TTL_SECONDS,
  LEGACY_SESSION_COOKIE,
  REFRESH_COOKIE,
  signAccessToken,
  verifyAccessToken,
  verifyRefreshToken,
} from "@/server/auth/jwt";

export async function proxy(req: NextRequest) {
  const refresh = await verifyRefreshToken(req.cookies.get(REFRESH_COOKIE)?.value);
  if (!refresh) {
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
*/

export const config = {
  matcher: ["/account/:path*", "/orders/:path*", "/checkout/:path*", "/organisation/:path*"],
};
