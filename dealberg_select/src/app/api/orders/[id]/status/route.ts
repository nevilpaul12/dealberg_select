// PATCH /api/orders/:id/status   { status?, paymentStatus? }        SUPER_ADMIN
// Fulfilment: PENDING → CONFIRMED → PROCESSING → SHIPPED → DELIVERED → RETURNED
//             (CANCELLED from PENDING/CONFIRMED/PROCESSING, which restocks the items)
// Payment:    PENDING → PAID | FAILED, FAILED → PAID | PENDING, PAID → REFUNDED
// Invalid jumps get 409 with the allowed next states.
import { requireRole } from "@/server/auth/guards";
import { ok, parseBody, route } from "@/server/http";
import { changeOrderStatus } from "@/server/services/order";
import { changeOrderStatusSchema } from "@/server/validators/order";

export const PATCH = route(async (req, ctx: RouteContext<"/api/orders/[id]/status">) => {
  const admin = await requireRole("SUPER_ADMIN");
  const input = await parseBody(req, changeOrderStatusSchema);
  return ok(await changeOrderStatus(admin, (await ctx.params).id, input));
});
