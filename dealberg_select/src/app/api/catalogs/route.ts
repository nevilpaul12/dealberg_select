// /api/catalogs — named sets of offers (not the product catalogue, which is /api/catalog).
//   GET  — ORG_ADMIN: own company's. SUPER_ADMIN: all  ?owner=DEALBERG|COMPANY&orgId=1
//   POST — ORG_ADMIN creates one for their company; SUPER_ADMIN creates a DealBerg one
//          { name, description?, startsOn? (today if left out), endsOn?, isActive?, limit?: { quantity, period } | null,
//            benefit?: { type: "DISCOUNT", percent } | { type: "COUPON", couponId } | { type: "NONE" },
//            audience: { everyone: true } | { teamIds, userIds } (company) | { orgIds } (DealBerg) }
import { requireRole } from "@/server/auth/guards";
import { created, ok, parseBody, parseQuery, route } from "@/server/http";
import { createCatalog, listCatalogs } from "@/server/services/offer-catalog";
import { createCatalogSchema, listCatalogsQuery } from "@/server/validators/offer-catalog";

export const GET = route(async (req) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  return ok(await listCatalogs(actor, parseQuery(req, listCatalogsQuery)));
});

export const POST = route(async (req) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  return created(await createCatalog(actor, await parseBody(req, createCatalogSchema)));
});
