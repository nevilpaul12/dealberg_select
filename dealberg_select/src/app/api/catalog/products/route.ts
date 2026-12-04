// GET /api/catalog/products — search, filter, sort and page the catalogue (public).
//   ?super=6 &category=136 &brand=35,36 &q=noise &min=500 &max=5000 &discount=25
//   &sort=featured|price-asc|price-desc|discount|new &page=0 &size=24
// Returns { products, total, page, size, brands } — `brands` are facet counts within the
// current super-category / category / search, for the shop's brand filter.
//
// Prices are the viewer's own: signed-in people get their offers, guests get member prices.
//
// Data comes from the DealBerg products API (via the in-memory snapshot in src/server/catalog).
import { getCurrentUser } from "@/server/auth/guards";
import { queryProducts } from "@/server/catalog";
import { ok, parseQuery, route } from "@/server/http";
import { getOfferBook } from "@/server/services/offers";
import { productQuerySchema, toCatalogQuery } from "@/server/validators/catalog";

export const GET = route(async (req) => {
  const query = toCatalogQuery(parseQuery(req, productQuerySchema));
  return ok(await queryProducts(query, await getOfferBook(await getCurrentUser())));
});
