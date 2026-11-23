// Proxy (called "middleware" before Next.js 16) runs BEFORE a page renders.
//
// An OPTIMISTIC check only: "does this request carry a validly signed session cookie?"
// It never queries the database (that would slow every navigation). The real permission
// checks still happen in each API route via requireUser() / requireRole().
//
// Signed-out visitors to account pages are sent home with the login modal open, then
// brought back to where they were going (?next=...) once they sign in.
import { NextResponse, type NextRequest } from "next/server";

import { SESSION_COOKIE, verifySession } from "@/server/auth/jwt";

export async function proxy(req: NextRequest) {
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  if (session) return NextResponse.next();

  const url = req.nextUrl.clone();
  url.pathname = "/";
  url.search = "";
  url.searchParams.set("login", "1");
  url.searchParams.set("next", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/account/:path*", "/orders/:path*", "/checkout/:path*"],
};
