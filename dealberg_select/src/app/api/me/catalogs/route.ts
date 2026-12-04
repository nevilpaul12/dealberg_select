// GET /api/me/catalogs — the catalogs the signed-in person can shop, each with its first 12 products.
import { requireUser } from "@/server/auth/guards";
import { ok, route } from "@/server/http";
import { listMyCatalogs } from "@/server/services/my-catalogs";
import { getOfferBook } from "@/server/services/offers";

export const GET = route(async () => {
  const me = await requireUser();
  return ok(await listMyCatalogs(me, await getOfferBook(me)));
});
