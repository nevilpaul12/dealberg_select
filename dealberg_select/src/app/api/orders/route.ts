// /api/orders
//   GET  — my orders, newest first (SUPER_ADMIN: all orders)
//          ?status=PENDING&paymentStatus=PAID&q=DBS-2026&from=2026-11-01&to=2026-11-30&page=1
//          admins also: &userId=5&orgId=1
//   POST — checkout: turns the cart into an order
//          { shippingAddressId, paymentMethod?: "COD" | "UPI" | "CARD", notes?,
//            walletAmount?: "2000.00", byod?: true, expectedTotal?: "46500.00",
//            items?: [{ productId | sku, quantity }] }   ← "buy now": order these, cart untouched
import { requireUser } from "@/server/auth/guards";
import { created, ok, parseBody, parseQuery, route } from "@/server/http";
import { sendEmailsAfterResponse } from "@/server/services/email";
import { listOrders, placeOrder } from "@/server/services/order";
import { listOrdersQuery, placeOrderSchema } from "@/server/validators/order";

export const GET = route(async (req) => {
  const user = await requireUser();
  const { orders, meta } = await listOrders(user, parseQuery(req, listOrdersQuery));
  return ok(orders, meta);
});

export const POST = route(async (req) => {
  const user = await requireUser();
  const input = await parseBody(req, placeOrderSchema);
  const order = await placeOrder(user, input);
  sendEmailsAfterResponse();
  return created(order);
});
