// POST /api/auth/refresh — swaps a valid refresh token for a new 15-minute access token.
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
