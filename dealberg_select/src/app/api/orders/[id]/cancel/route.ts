// POST /api/orders/:id/cancel — the customer cancels their own order.
// Allowed while PENDING or CONFIRMED; the items go back into stock.
import { requireUser } from "@/server/auth/guards";
import { ok, route } from "@/server/http";
import { sendEmailsAfterResponse } from "@/server/services/email";
import { cancelOrder } from "@/server/services/order";

export const POST = route(async (_req, ctx: RouteContext<"/api/orders/[id]/cancel">) => {
  const user = await requireUser();
  const order = await cancelOrder(user, (await ctx.params).id);
  sendEmailsAfterResponse();
  return ok(order);
});
