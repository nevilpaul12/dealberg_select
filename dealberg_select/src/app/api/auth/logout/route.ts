// POST /api/auth/logout — clears the session cookie. POST (not GET) so a link or
// <img src="/api/auth/logout"> on another site can't log people out.
import { clearSession } from "@/server/auth/session";
import { ok, route } from "@/server/http";

export const POST = route(async () => {
  await clearSession();
  return ok({ signedOut: true });
});
