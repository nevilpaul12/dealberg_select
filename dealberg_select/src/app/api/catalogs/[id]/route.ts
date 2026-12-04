// /api/catalogs/:id      ORG_ADMIN (own company; others are 404) · SUPER_ADMIN (reads all, changes DealBerg's)
//   GET    — the catalog with its products
//   PATCH  — any field from POST; `audience` replaces the whole audience
//   DELETE — only if nobody has ordered through it (otherwise set isActive: false)
import { requireRole } from "@/server/auth/guards";
import { ok, parseBody, parseId, route } from "@/server/http";
import { deleteCatalog, getCatalogDetail, updateCatalog } from "@/server/services/offer-catalog";
import { updateCatalogSchema } from "@/server/validators/offer-catalog";

type Ctx = RouteContext<"/api/catalogs/[id]">;

export const GET = route(async (_req, ctx: Ctx) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  return ok(await getCatalogDetail(actor, parseId((await ctx.params).id, "Catalog")));
});

export const PATCH = route(async (req, ctx: Ctx) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  const id = parseId((await ctx.params).id, "Catalog");
  return ok(await updateCatalog(actor, id, await parseBody(req, updateCatalogSchema)));
});

export const DELETE = route(async (_req, ctx: Ctx) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  return ok(await deleteCatalog(actor, parseId((await ctx.params).id, "Catalog")));
});
