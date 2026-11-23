// GET /api/auth/session — "who am I?" for the storefront's first paint.
// Same as GET /api/me, except a signed-out visitor gets 200 { data: null } instead of 401,
// so every guest page load doesn't log a red 401 in the browser console.
import { getCurrentUser } from "@/server/auth/guards";
import { ok, route } from "@/server/http";

export const GET = route(async () => ok(await getCurrentUser()));
