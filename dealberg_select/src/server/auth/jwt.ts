// Dual-token JWT signing/verification is commented out for now in favor of dummy logins.
// Uncomment the block below when re-enabling 15-minute access + 7-day refresh JWT auth.

export const DUMMY_SESSION_COOKIE = "dbs_dummy_user";
export const DUMMY_SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

/*
import { jwtVerify, SignJWT } from "jose";

export const ACCESS_COOKIE = "dbs_access";
export const REFRESH_COOKIE = "dbs_refresh";
export const LEGACY_SESSION_COOKIE = "dbs_session";

export const ACCESS_TTL_SECONDS = 15 * 60; // 15 minutes
export const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

export type TokenKind = "access" | "refresh";
export type SessionPayload = { sub: string; role: string; type: TokenKind };

function secretKey() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error("JWT_SECRET must be set and at least 32 characters (see .env.example)");
  return new TextEncoder().encode(secret);
}

async function signToken(payload: { sub: string; role: string }, type: TokenKind, ttlSeconds: number) {
  return new SignJWT({ role: payload.role, type })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub) // "sub" (subject) = the user id
    .setIssuedAt()
    .setExpirationTime(`${ttlSeconds}s`)
    .sign(secretKey());
}

export const signAccessToken = (payload: { sub: string; role: string }) => signToken(payload, "access", ACCESS_TTL_SECONDS);

export const signRefreshToken = (payload: { sub: string; role: string }) => signToken(payload, "refresh", REFRESH_TTL_SECONDS);

async function verifyToken(token: string | undefined, expectedType: TokenKind): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    if (typeof payload.sub !== "string" || typeof payload.role !== "string" || payload.type !== expectedType) return null;
    return { sub: payload.sub, role: payload.role, type: expectedType };
  } catch {
    return null;
  }
}

export const verifyAccessToken = (token: string | undefined) => verifyToken(token, "access");

export const verifyRefreshToken = (token: string | undefined) => verifyToken(token, "refresh");
*/
