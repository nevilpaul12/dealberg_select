// DELETE /api/catalogs/:id/products/:productId — take one product out. To add: PATCH /api/catalogs/:id/products
import { requireRole } from "@/server/auth/guards";
import { ok, parseId, route } from "@/server/http";
import { removeCatalogProduct } from "@/server/services/offer-catalog";

type Ctx = RouteContext<"/api/catalogs/[id]/products/[productId]">;

export const DELETE = route(async (_req, ctx: Ctx) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  const { id, productId } = await ctx.params;
  return ok(await removeCatalogProduct(actor, parseId(id, "Catalog"), parseId(productId, "Product")));
});
