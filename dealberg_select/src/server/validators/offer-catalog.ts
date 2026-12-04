import { z } from "zod";

import { LimitPeriod } from "@/generated/prisma/enums";

import { atLeastOneField, idField, NOTHING_TO_UPDATE } from "./common";

/** { quantity: 2, period: "MONTH" } or null for no limit. Shared with the organization's overall limit. */
export const limitField = z.object({ quantity: z.number().int().min(1).max(10_000), period: z.enum(LimitPeriod) }).nullable();

const percent = z.number().min(0.01).max(99.99).multipleOf(0.01);
/** { percent: 2, max: 1000 } (max per order, null = none), or null for no cashback. */
export const cashbackField = z.object({ percent, max: z.number().min(1).max(9_999_999).multipleOf(0.01).nullable().default(null) }).nullable();

/** BYOD: full reimbursement, up to a rupee amount, or a percentage. */
export const byodField = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("OFF") }),
  z.object({ mode: z.literal("FULL") }),
  z.object({ mode: z.literal("MAX_AMOUNT"), value: z.number().min(1).max(9_999_999).multipleOf(0.01) }),
  z.object({ mode: z.literal("PERCENT"), value: percent }),
]);

/** What people get on every product in the catalog: one discount, a coupon code, or nothing. */
export const benefitField = z.discriminatedUnion("type", [
  z.object({ type: z.literal("DISCOUNT"), percent }),
  z.object({ type: z.literal("COUPON"), couponId: idField }),
  z.object({ type: z.literal("NONE") }),
]);

const name = z.string().trim().min(1, "Name is required").max(150);

/**
 * Who it's for.
 *   company catalog  → everyone: true (the whole company), or teamIds and/or userIds
 *   DealBerg catalog → everyone: true (every company), or orgIds
 */
const ids = z.array(idField).max(500).default([]);
const audience = z.object({ everyone: z.boolean().default(false), orgIds: ids, teamIds: ids, userIds: ids });

const fields = {
  name,
  description: z.string().trim().max(500).nullish(),
  startsOn: z.iso.date().nullish(), // first day, India time. A new catalog starts today if it's left out
  endsOn: z.iso.date().nullish(), // last day, included
  isActive: z.boolean().optional(),
  limit: limitField.optional(),
  cashback: cashbackField.optional(),
  benefit: benefitField.optional(),
};

export const createCatalogSchema = z.object({ ...fields, benefit: benefitField.default({ type: "NONE" }), audience });
export const updateCatalogSchema = z
  .object({ ...fields, name: name.optional(), audience: audience.optional() })
  .refine(atLeastOneField, NOTHING_TO_UPDATE);

const productIds = z.array(idField).max(1000, "Up to 1,000 products at a time").default([]);
/** Many products at once. */
export const changeCatalogProductsSchema = z
  .object({ add: productIds, remove: productIds })
  .refine((v) => v.add.length > 0 || v.remove.length > 0, { message: "Choose at least one product" })
  .refine((v) => !v.add.some((id) => v.remove.includes(id)), { message: "A product can't be both added and removed" });

export const listCatalogsQuery = z.object({
  orgId: z.string().regex(/^\d+$/).transform(BigInt).optional(), // SUPER_ADMIN only
  owner: z.enum(["DEALBERG", "COMPANY"]).optional(), // SUPER_ADMIN only
});

export const myCatalogQuery = z.object({
  page: z.coerce.number().int().min(0).default(0),
  size: z.coerce.number().int().min(1).max(100).default(48),
});
