import { z } from "zod";

import { quantity } from "./cart";
import { atLeastOneField, idField, NOTHING_TO_UPDATE } from "./common";

/** "diwali10 " → "DIWALI10" */
export const couponCode = z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,20}$/, "Use 3 to 20 letters, numbers, - or _");

const fields = {
  name: z.string().trim().min(1, "Name is required").max(150),
  discountPercent: z.number().min(0.01, "Enter a discount above 0%").max(99.99, "Enter a discount below 100%").multipleOf(0.01),
  /** Most rupees one order can get off; null = no maximum. */
  maxDiscount: z.number().min(1, "Enter a maximum of at least ₹1").max(9_999_999_999).multipleOf(0.01).nullable(),
  /** What the products must cost before the coupon, without delivery; null = no minimum. */
  minTotal: z.number().min(1, "Enter a minimum of at least ₹1").max(9_999_999_999).multipleOf(0.01).nullable(),
  /** Only products in these catalogs; null = every product. */
  catalogIds: z.array(idField).min(1, "Choose at least one catalog").max(200).nullable(),
  /** SUPER_ADMIN only: the companies a DealBerg coupon is for; null = every company. */
  orgIds: z.array(idField).min(1, "Choose at least one company").max(500).nullable(),
  startsOn: z.iso.date(), // first day, India time
  expiresOn: z.iso.date(), // last day, included
  isActive: z.boolean(),
};

export const createCouponSchema = z.object({
  ...fields,
  code: couponCode,
  maxDiscount: fields.maxDiscount.default(null),
  minTotal: fields.minTotal.default(null),
  catalogIds: fields.catalogIds.default(null),
  orgIds: fields.orgIds.optional(),
  startsOn: fields.startsOn.optional(),
  isActive: fields.isActive.optional(),
});

/** The code can't change: people may already have it. */
export const updateCouponSchema = z.object(fields).partial().strict().refine(atLeastOneField, NOTHING_TO_UPDATE);

export const previewCouponSchema = z.object({
  code: couponCode,
  /** "Buy now": price these instead of the cart. */
  items: z.array(z.object({ productId: idField, quantity })).min(1).max(50).optional(),
});

export const listCouponsQuery = z.object({
  orgId: z.string().regex(/^\d+$/).transform(BigInt).optional(), // SUPER_ADMIN only
  owner: z.enum(["DEALBERG", "COMPANY"]).optional(), // SUPER_ADMIN only
});
