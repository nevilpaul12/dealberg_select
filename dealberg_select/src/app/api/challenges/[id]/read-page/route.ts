// POST /api/challenges/:id/read-page — read the competitor's link: price, name, stock.   SUPER_ADMIN
//   Only if the site's robots.txt allows bots. Saves nothing; the reviewer still decides.
//   → { outcome: "FOUND" | "NO_PRICE" | "NOT_ALLOWED" | "REFUSED" | "FAILED", price, currency, title, inStock, site, url, message, readAt }
import { requireRole } from "@/server/auth/guards";
import { ok, parseId, route } from "@/server/http";
import { readChallengePage } from "@/server/services/challenge";

export const POST = route(async (_req, ctx: RouteContext<"/api/challenges/[id]/read-page">) => {
  await requireRole("SUPER_ADMIN");
  return ok(await readChallengePage(parseId((await ctx.params).id, "Challenge")));
});
