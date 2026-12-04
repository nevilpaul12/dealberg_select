import { z } from "zod";

import { OrderStatus, PaymentMethod, PaymentStatus } from "@/generated/prisma/enums";

import { quantity } from "./cart";
import { couponCode } from "./coupon";
import { atLeastOneField, idField, NOTHING_TO_UPDATE, paginationQuery } from "./common";

export const placeOrderSchema = z.object({
  shippingAddressId: idField,
  paymentMethod: z.enum(PaymentMethod).default(PaymentMethod.COD),
  notes: z.string().trim().max(500).optional(),
  /** Bring your own device: full price now, reimbursed by the company later. */
  byod: z.boolean().optional(),
  couponCode: couponCode.optional(),
  /** How much to pay from the wallet ("2000.00"). */
  walletAmount: z.string().regex(/^\d{1,10}\.\d{2}$/).optional(),
  /** The total the shopper was shown ("46500.00"). If the real total differs, the order is refused. */
  expectedTotal: z.string().regex(/^\d{1,10}\.\d{2}$/).optional(),
  /** "Buy now": order exactly these items and leave the cart alone. Omit to check out the cart. */
  items: z
    .array(z.object({ productId: idField, quantity }))
    .min(1)
    .max(50)
    .optional(),
});

export const listOrdersQuery = paginationQuery.extend({
  status: z.enum(OrderStatus).optional(),
  paymentStatus: z.enum(PaymentStatus).optional(),
  q: z.string().trim().max(30).optional(), // order number, e.g. "DBS-20261123"
  from: z.iso.date().optional(), // placed on/after, "2026-11-01"
  to: z.iso.date().optional(), // placed on/before
  // SUPER_ADMIN only (ignored for everyone else):
  userId: z.string().regex(/^\d+$/).transform(BigInt).optional(),
  orgId: z.string().regex(/^\d+$/).transform(BigInt).optional(),
});

export const changeOrderStatusSchema = z
  .object({
    status: z.enum(OrderStatus).optional(),
    paymentStatus: z.enum(PaymentStatus).optional(),
    carrier: z.string().trim().max(80).nullish(),
    trackingNumber: z.string().trim().max(80).nullish(),
    trackingUrl: z.url({ protocol: /^https?$/ }).max(500).nullish(),
  })
  .refine(atLeastOneField, NOTHING_TO_UPDATE);
