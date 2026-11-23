import { z } from "zod";

import { OrderStatus, PaymentMethod, PaymentStatus } from "@/generated/prisma/enums";

import { quantity } from "./cart";
import { idField, paginationQuery } from "./common";

export const placeOrderSchema = z.object({
  shippingAddressId: idField,
  paymentMethod: z.enum(PaymentMethod).default(PaymentMethod.COD),
  notes: z.string().trim().max(500).optional(),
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
  .object({ status: z.enum(OrderStatus).optional(), paymentStatus: z.enum(PaymentStatus).optional() })
  .refine((v) => v.status || v.paymentStatus, { message: "Send status and/or paymentStatus" });
