// /api/coupons
//   GET  — ORG_ADMIN: own company's. SUPER_ADMIN: all  ?owner=DEALBERG|COMPANY&orgId=1
//   POST — ORG_ADMIN creates one for their company; SUPER_ADMIN creates a DealBerg one
//          { name, code, discountPercent, maxDiscount? (₹ per order), expiresOn, startsOn? (default today),
//            minTotal? (₹ of products), catalogIds? (only their products; null = every product),
//            isActive?, orgIds? (SUPER_ADMIN: only these companies; left out = every company) }
//   Each employee can use a coupon once.
import { requireRole } from "@/server/auth/guards";
import { created, ok, parseBody, parseQuery, route } from "@/server/http";
import { createCoupon, listCoupons } from "@/server/services/coupon";
import { createCouponSchema, listCouponsQuery } from "@/server/validators/coupon";

export const GET = route(async (req) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  return ok(await listCoupons(actor, parseQuery(req, listCouponsQuery)));
});

export const POST = route(async (req) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  return created(await createCoupon(actor, await parseBody(req, createCouponSchema)));
});
