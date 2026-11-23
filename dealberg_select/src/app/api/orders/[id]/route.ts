// GET /api/orders/:id — one order with items and delivery address.
// :id can be the numeric id or the order number (DBS-20261123-7KQ2M).
// Other people's orders → 404 (SUPER_ADMIN can see all).
import { requireUser } from "@/server/auth/guards";
import { ok, route } from "@/server/http";
import { getOrder } from "@/server/services/order";

export const GET = route(async (_req, ctx: RouteContext<"/api/orders/[id]">) => {
  const user = await requireUser();
  return ok(await getOrder(user, (await ctx.params).id));
});
