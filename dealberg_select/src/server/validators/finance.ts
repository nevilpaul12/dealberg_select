import { z } from "zod";

import { LedgerType, ReimbursementStatus } from "@/generated/prisma/enums";

import { paginationQuery } from "./common";

const orgId = z.string().regex(/^\d+$/).transform(BigInt).optional(); // SUPER_ADMIN only
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use YYYY-MM");

/** A company's bill for one month. SUPER_ADMIN must say which company. */
export const statementQuery = z.object({ month, orgId });

/** Totals per employee and team, from one month to another (both included). */
export const reportQuery = z.object({ from: month, to: month, orgId }).refine((v) => v.from <= v.to, { path: ["to"], message: "Must not be before `from`" });

export const transactionsQuery = paginationQuery.extend({ orgId, type: z.enum(LedgerType).optional() });

export const listReimbursementsQuery = paginationQuery.extend({ status: z.enum(ReimbursementStatus).optional() });

export const decideReimbursementSchema = z
  .object({ status: z.enum(["APPROVED", "REJECTED", "PAID"]), note: z.string().trim().max(300).optional(), reference: z.string().trim().max(100).optional() })
  .refine((v) => v.status !== "REJECTED" || v.note, { path: ["note"], message: "Give a reason" })
  .refine((v) => v.status !== "PAID" || v.reference, { path: ["reference"], message: "Give a payroll or payment reference" });
