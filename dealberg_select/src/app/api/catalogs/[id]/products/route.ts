// PATCH /api/catalogs/:id/products — add and remove many products at once (e.g. a whole category)
//   { add: ["101", "102"], remove: ["103"] }
import { requireRole } from "@/server/auth/guards";
import { ok, parseBody, parseId, route } from "@/server/http";
import { changeCatalogProducts } from "@/server/services/offer-catalog";
import { changeCatalogProductsSchema } from "@/server/validators/offer-catalog";

export const PATCH = route(async (req, ctx: RouteContext<"/api/catalogs/[id]/products">) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  const id = parseId((await ctx.params).id, "Catalog");
  return ok(await changeCatalogProducts(actor, id, await parseBody(req, changeCatalogProductsSchema)));
});
