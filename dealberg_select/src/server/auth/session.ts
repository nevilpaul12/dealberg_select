// Reading/writing the login cookies inside Route Handlers.
import "server-only";

import { cookies } from "next/headers";

import {
  ACCESS_COOKIE,
  ACCESS_TTL_SECONDS,
  LEGACY_SESSION_COOKIE,
  REFRESH_COOKIE,
  REFRESH_TTL_SECONDS,
  type SessionPayload,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from "./jwt";

const cookieOptions = (maxAge: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge,
});

export async function createSession(user: { id: bigint; role: string }) {
  const payload = { sub: user.id.toString(), role: user.role };
  const [accessToken, refreshToken] = await Promise.all([signAccessToken(payload), signRefreshToken(payload)]);
  const jar = await cookies();
  jar.set(ACCESS_COOKIE, accessToken, cookieOptions(ACCESS_TTL_SECONDS));
  jar.set(REFRESH_COOKIE, refreshToken, cookieOptions(REFRESH_TTL_SECONDS));
  jar.delete(LEGACY_SESSION_COOKIE);
}

export async function issueAccessCookie(user: { id: bigint; role: string }) {
  const accessToken = await signAccessToken({ sub: user.id.toString(), role: user.role });
  (await cookies()).set(ACCESS_COOKIE, accessToken, cookieOptions(ACCESS_TTL_SECONDS));
}

export async function readRefreshToken(): Promise<SessionPayload | null> {
  return verifyRefreshToken((await cookies()).get(REFRESH_COOKIE)?.value);
}

export async function readSession(): Promise<SessionPayload | null> {
  const jar = await cookies();
  const refresh = await verifyRefreshToken(jar.get(REFRESH_COOKIE)?.value);
  if (!refresh) return null;

  const access = await verifyAccessToken(jar.get(ACCESS_COOKIE)?.value);
  if (!access || access.sub !== refresh.sub) return null;
  return access;
}

export async function clearSession() {
  const jar = await cookies();
  jar.delete(ACCESS_COOKIE);
  jar.delete(REFRESH_COOKIE);
  jar.delete(LEGACY_SESSION_COOKIE);
}
