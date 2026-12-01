// /api/cart/:productId
//   PATCH  — set quantity { quantity: 1..99 }
//   DELETE — remove this product from the cart
import { requireUser } from "@/server/auth/guards";
import { ok, parseBody, parseId, route } from "@/server/http";
import { removeFromCart, setCartQuantity } from "@/server/services/cart";
import { setCartQuantitySchema } from "@/server/validators/cart";

type Ctx = RouteContext<"/api/cart/[productId]">;

export const PATCH = route(async (req, ctx: Ctx) => {
  const user = await requireUser();
  const productId = parseId((await ctx.params).productId, "Cart item");
  const { quantity } = await parseBody(req, setCartQuantitySchema);
  return ok(await setCartQuantity(user, productId, quantity));
});

export const DELETE = route(async (_req, ctx: Ctx) => {
  const user = await requireUser();
  return ok(await removeFromCart(user, parseId((await ctx.params).productId, "Cart item")));
});
