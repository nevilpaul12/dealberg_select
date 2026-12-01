// GET /api/catalog/categories — super categories with their categories and product counts (public).
import { getSuperCategories } from "@/server/catalog";
import { ok, route } from "@/server/http";

export const GET = route(async () => ok(await getSuperCategories()));
