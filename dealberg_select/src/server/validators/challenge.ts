import { z } from "zod";

import { ChallengeStatus } from "@/generated/prisma/enums";

import { quantity } from "./cart";
import { idField, paginationQuery } from "./common";

export const createChallengeSchema = z.object({
  productId: idField,
  quantity: quantity.default(1),
  competitorUrl: z.url({ protocol: /^https?$/, hostname: z.regexes.domain, error: "Paste the full product link, starting with https://" }).max(1000),
});

export const reviewChallengeSchema = z.discriminatedUnion("decision", [
  z.object({ decision: z.literal("APPROVE"), price: z.number().min(1).max(9_999_999_999).multipleOf(0.01), validHours: z.number().int().min(1).max(168).default(48) }),
  z.object({ decision: z.literal("REJECT"), reason: z.string().trim().min(1).max(300) }),
]);

export const listChallengesQuery = paginationQuery.extend({ status: z.enum(ChallengeStatus).optional() });
