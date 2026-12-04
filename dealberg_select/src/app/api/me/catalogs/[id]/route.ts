// GET /api/me/catalogs/:id?page=0&size=48 — one catalog and its products, at this person's prices.
import { requireUser } from "@/server/auth/guards";
import { ok, parseId, parseQuery, route } from "@/server/http";
import { getMyCatalog } from "@/server/services/my-catalogs";
import { getOfferBook } from "@/server/services/offers";
import { myCatalogQuery } from "@/server/validators/offer-catalog";

export const GET = route(async (req, ctx: RouteContext<"/api/me/catalogs/[id]">) => {
  const me = await requireUser();
  const id = parseId((await ctx.params).id, "Catalog");
  return ok(await getMyCatalog(me, await getOfferBook(me), id, parseQuery(req, myCatalogQuery)));
});
