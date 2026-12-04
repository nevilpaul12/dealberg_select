// POST /api/coupons/preview { code, items? } — what my cart (or these items) would cost with the coupon.
// Same shape as GET /api/cart, plus `coupon`. Saves nothing; the code is checked again when ordering.
import { requireUser } from "@/server/auth/guards";
import { ok, parseBody, route } from "@/server/http";
import { previewCoupon } from "@/server/services/cart";
import { previewCouponSchema } from "@/server/validators/coupon";

export const POST = route(async (req) => {
  const user = await requireUser();
  const { code, items } = await parseBody(req, previewCouponSchema);
  return ok(await previewCoupon(user, code, items));
});
