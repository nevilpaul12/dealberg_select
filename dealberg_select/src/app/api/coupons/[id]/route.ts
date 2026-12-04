// /api/coupons/:id      ORG_ADMIN (own company; others are 404) · SUPER_ADMIN (reads all, changes DealBerg's)
//   GET    — one coupon
//   PATCH  — name, discountPercent, maxDiscount, minTotal, catalogIds, orgIds, startsOn, expiresOn, isActive (the code can't change)
//   DELETE — only if nobody has ordered with it (otherwise set isActive: false)
import { requireRole } from "@/server/auth/guards";
import { ok, parseBody, parseId, route } from "@/server/http";
import { deleteCoupon, getCoupon, updateCoupon } from "@/server/services/coupon";
import { updateCouponSchema } from "@/server/validators/coupon";

type Ctx = RouteContext<"/api/coupons/[id]">;

export const GET = route(async (_req, ctx: Ctx) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  return ok(await getCoupon(actor, parseId((await ctx.params).id, "Coupon")));
});

export const PATCH = route(async (req, ctx: Ctx) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  const id = parseId((await ctx.params).id, "Coupon");
  return ok(await updateCoupon(actor, id, await parseBody(req, updateCouponSchema)));
});

export const DELETE = route(async (_req, ctx: Ctx) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  return ok(await deleteCoupon(actor, parseId((await ctx.params).id, "Coupon")));
});
