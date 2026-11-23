// /api/cart                          the signed-in user's cart
//   GET    — items with live prices, availability flags and totals
//   POST   — add { productId, quantity? = 1 } (already in cart → quantity increases)
//   DELETE — empty the cart
// Every response returns the full updated cart, so the UI can re-render from one payload.
import { requireUser } from "@/server/auth/guards";
import { ok, parseBody, route } from "@/server/http";
import { addToCart, clearCart, getCart } from "@/server/services/cart";
import { addToCartSchema } from "@/server/validators/cart";

export const GET = route(async () => ok(await getCart(await requireUser())));

export const POST = route(async (req) => {
  const user = await requireUser();
  const { productId, quantity } = await parseBody(req, addToCartSchema);
  return ok(await addToCart(user, productId, quantity));
});

export const DELETE = route(async () => ok(await clearCart(await requireUser())));
