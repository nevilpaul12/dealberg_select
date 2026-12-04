// GET /api/auth/session — "who am I?" for the storefront's first paint (null for a guest).
// Renews the access token if only the refresh token is still valid.
import { cookies } from "next/headers";

import { getCurrentUser, loadActiveUserById } from "@/server/auth/guards";
import { ACCESS_COOKIE, LEGACY_SESSION_COOKIE, REFRESH_COOKIE } from "@/server/auth/jwt";
import { clearSession, issueAccessCookie, readRefreshToken } from "@/server/auth/session";
import { ok, route } from "@/server/http";

export const GET = route(async () => {
  const current = await getCurrentUser();
  if (current) return ok(current);

  const refresh = await readRefreshToken();
  if (refresh) {
    const user = await loadActiveUserById(refresh.sub);
    if (user) {
      await issueAccessCookie(user);
      return ok(user);
    }
  }

  const jar = await cookies();
  if (jar.has(ACCESS_COOKIE) || jar.has(REFRESH_COOKIE) || jar.has(LEGACY_SESSION_COOKIE)) {
    await clearSession();
  }
  return ok(null);
});
