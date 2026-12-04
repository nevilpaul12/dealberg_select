// Input rules for product requests and support tickets.
import { z } from "zod";

import { ProductRequestStatus, TicketCategory, TicketStatus } from "@/generated/prisma/enums";

import { atLeastOneField, NOTHING_TO_UPDATE, paginationQuery } from "./common";

const text = (max: number) => z.string().trim().min(1).max(max);
/** "" → null, so an admin can clear a note. */
const clearableText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null)
    .nullable();

const listFilters = {
  q: z.string().trim().max(150).optional(),
  orgId: z.string().regex(/^\d+$/).transform(BigInt).optional(), // SUPER_ADMIN only
  userId: z.string().regex(/^\d+$/).transform(BigInt).optional(), // SUPER_ADMIN only
};

// ── Product requests ──

/** POST /api/product-requests — an employee asks DealBerg to stock something. */
export const createProductRequestSchema = z.object({
  productName: text(200),
  brand: text(100).optional(),
  productUrl: z.url({ protocol: /^https?$/, error: "Paste the full link, starting with https://" }).max(1000).optional(),
  quantity: z.number().int().min(1).max(1000).default(1),
  notes: text(1000).optional(),
});

/** PATCH /api/product-requests/:id — DealBerg answers. */
export const updateProductRequestSchema = z
  .object({ status: z.enum(ProductRequestStatus).optional(), adminNote: clearableText(1000).optional() })
  .refine(atLeastOneField, NOTHING_TO_UPDATE);

export const listProductRequestsQuery = paginationQuery.extend({ ...listFilters, status: z.enum(ProductRequestStatus).optional() });

// ── Support tickets ──

/** POST /api/support-tickets — an employee asks for help, optionally about one of their orders. */
export const createSupportTicketSchema = z.object({
  category: z.enum(TicketCategory).default(TicketCategory.OTHER),
  subject: text(150),
  message: text(5000),
  orderNumber: z.string().trim().max(30).optional(),
});

/** PATCH /api/support-tickets/:id — DealBerg works on it. */
export const updateSupportTicketSchema = z
  .object({ status: z.enum(TicketStatus).optional(), resolution: clearableText(2000).optional() })
  .refine(atLeastOneField, NOTHING_TO_UPDATE);

export const listSupportTicketsQuery = paginationQuery.extend({
  ...listFilters,
  status: z.enum(TicketStatus).optional(),
  category: z.enum(TicketCategory).optional(),
});
