// POST /api/auth/refresh — dual-token refresh is commented out while using dummy logins.
import { getCurrentUser } from "@/server/auth/guards";
import { ok, route, unauthorized } from "@/server/http";

export const POST = route(async () => {
  const user = await getCurrentUser();
  if (!user) throw unauthorized("Session expired. Please log in again.");
  return ok(user);
});

/*
import { loadActiveUserById } from "@/server/auth/guards";
import { clearSession, issueAccessCookie, readRefreshToken } from "@/server/auth/session";
import { ok, route, unauthorized } from "@/server/http";

export const POST = route(async () => {
  const refresh = await readRefreshToken();
  if (!refresh) {
    await clearSession();
    throw unauthorized("Session expired. Please log in again.");
  }

  const user = await loadActiveUserById(refresh.sub);
  if (!user) {
    await clearSession();
    throw unauthorized("Session expired. Please log in again.");
  }

  await issueAccessCookie(user);
  return ok(user);
});
*/
