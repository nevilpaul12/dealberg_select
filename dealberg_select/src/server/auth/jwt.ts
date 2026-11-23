// Signing and verifying session tokens (JWT).
//
// No "server-only" marker here on purpose: proxy.ts (Phase 8) needs to verify tokens
// too. It still only ever runs on the server — nothing in the browser imports it.
//
// A JWT is three base64 parts: header.payload.signature. Anyone can READ the payload,
// but only someone holding JWT_SECRET can produce a valid signature — so the server
// can trust "sub: 42" without a database lookup. Never put secrets in the payload.
import { jwtVerify, SignJWT } from "jose";

export const SESSION_COOKIE = "dbs_session";
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

export type SessionPayload = { sub: string; role: string };

function secretKey() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error("JWT_SECRET must be set and at least 32 characters (see .env.example)");
  return new TextEncoder().encode(secret);
}

export async function signSession(payload: SessionPayload) {
  return new SignJWT({ role: payload.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub) // "sub" (subject) = the user id
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(secretKey());
}

/** Returns the payload, or null if the token is missing, tampered with, or expired. */
export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    if (typeof payload.sub !== "string" || typeof payload.role !== "string") return null;
    return { sub: payload.sub, role: payload.role };
  } catch {
    return null;
  }
}
