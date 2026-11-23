// Reading/writing the session cookie inside Route Handlers.
import "server-only";

import { cookies } from "next/headers";

import { SESSION_COOKIE, SESSION_TTL_SECONDS, signSession, verifySession } from "./jwt";

export async function createSession(user: { id: bigint; role: string }) {
  const token = await signSession({ sub: user.id.toString(), role: user.role });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, // JavaScript in the browser can't read it → an XSS bug can't steal it
    secure: process.env.NODE_ENV === "production", // HTTPS-only in production
    sameSite: "lax", // not sent on cross-site POSTs → basic CSRF protection
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** The verified token payload from the request's cookie, or null. */
export async function readSession() {
  return verifySession((await cookies()).get(SESSION_COOKIE)?.value);
}
