import { z } from "zod";

import { AddressType } from "@/generated/prisma/enums";

import { atLeastOneField, NOTHING_TO_UPDATE, phoneField } from "./common";

const text = (max: number) => z.string().trim().min(1).max(max);

/** Postal fields shared by user addresses and an organization's address. */
export const addressFields = z.object({
  type: z.enum(AddressType).default(AddressType.HOME),
  /** Who receives the parcel, and their mobile (the courier calls this number). */
  contactName: text(100).nullish(),
  contactPhone: phoneField.nullish(),
  line1: text(255),
  line2: text(255).nullish(),
  landmark: text(100).nullish(),
  city: text(100),
  state: text(100),
  country: text(100).default("India"),
  pincode: z.string().trim().regex(/^[1-9]\d{5}$/, "Enter a valid 6-digit PIN code"), // India only, for now
});

export const createAddressSchema = addressFields.extend({ isDefault: z.boolean().default(false) });

export const updateAddressSchema = addressFields
  .partial()
  // .partial() keeps .default()s, which would silently reset type/country on every PATCH — so override them.
  .extend({ type: z.enum(AddressType).optional(), country: text(100).optional(), isDefault: z.boolean().optional() })
  .refine(atLeastOneField, NOTHING_TO_UPDATE);
