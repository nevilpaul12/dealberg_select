// GET /api/catalog/products — search, filter, sort and page the catalogue (public).
//   ?super=6 &category=136 &brand=35,36 &q=noise &min=500 &max=5000 &discount=25
//   &sort=featured|price-asc|price-desc|discount|new &page=0 &size=24
// Returns { products, total, page, size, brands } — `brands` are facet counts within the
// current super-category / category / search, for the shop's brand filter.
//
// Data comes from the DealBerg products API (via the in-memory snapshot in src/server/catalog).
import { queryProducts } from "@/server/catalog";
import { ok, parseQuery, route } from "@/server/http";
import { productQuerySchema, toCatalogQuery } from "@/server/validators/catalog";

export const GET = route(async (req) => ok(await queryProducts(toCatalogQuery(parseQuery(req, productQuerySchema)))));
