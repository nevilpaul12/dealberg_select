// BYOD reimbursements. The company pays the employee itself (payroll); Select keeps the trail.
//
//   REQUESTED → APPROVED | REJECTED       APPROVED → PAID (with a reference)
//   CANCELLED and RECOVERY_DUE are set by settlement.ts when the order is returned.
import "server-only";

import type { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";
import type { ReimbursementStatus } from "@/generated/prisma/enums";
import type { AuthUser } from "@/server/auth/guards";
import { prisma } from "@/server/db";
import { conflict, forbidden, notFound, paginate } from "@/server/http";
import type { decideReimbursementSchema, listReimbursementsQuery } from "@/server/validators/finance";

import { queueEmail } from "./email";

const include = {
  user: { select: { id: true, firstName: true, lastName: true, email: true } },
  order: { select: { orderNumber: true, subTotal: true, byodMode: true, byodValue: true, items: { select: { productName: true, quantity: true } } } },
} satisfies Prisma.ReimbursementInclude;

const FLOW: Partial<Record<ReimbursementStatus, ReimbursementStatus[]>> = { REQUESTED: ["APPROVED", "REJECTED"], APPROVED: ["PAID", "REJECTED"] };

function scope(actor: AuthUser): Prisma.ReimbursementWhereInput {
  if (actor.role === "SUPER_ADMIN") return {};
  return actor.role === "ORG_ADMIN" && actor.organization ? { orgId: actor.organization.id } : { userId: actor.id };
}

export async function listReimbursements(actor: AuthUser, query: z.output<typeof listReimbursementsQuery>) {
  const { status, ...page } = query;
  const where = { ...(status && { status }), ...scope(actor) };
  const { skip, take, meta } = paginate(page);
  const [rows, total] = await Promise.all([
    prisma.reimbursement.findMany({ where, include, orderBy: { id: "desc" }, skip, take }),
    prisma.reimbursement.count({ where }),
  ]);
  return { rows, meta: meta(total) };
}

export async function decideReimbursement(actor: AuthUser, id: bigint, input: z.output<typeof decideReimbursementSchema>) {
  // The company's money: only its own admin decides, and never on their own claim.
  return prisma.$transaction(async (tx) => {
    const orgId = actor.organization?.id;
    const claim = orgId ? await tx.reimbursement.findFirst({ where: { id, orgId }, include }) : null;
    if (!claim) throw notFound("Reimbursement");
    if (claim.userId === actor.id) throw forbidden("Another admin has to decide your own claim");
    if (!FLOW[claim.status]?.includes(input.status)) throw conflict(`Can't move a reimbursement from ${claim.status} to ${input.status}`, { allowed: FLOW[claim.status] ?? [] });

    // Only matches if the status is still what we read, so two admins can't both decide.
    const { count } = await tx.reimbursement.updateMany({
      where: { id, status: claim.status },
      data: { status: input.status, note: input.note, reference: input.reference, decidedById: actor.id },
    });
    if (count !== 1) throw conflict("This was just updated by someone else. Reload and try again.");

    if (input.status === "PAID") {
      await tx.ledgerEntry.create({
        data: { key: `reimbursement:${id}`, type: "REIMBURSEMENT", payer: "COMPANY", amount: claim.amount, orgId: claim.orgId, userId: claim.userId, orderId: claim.orderId },
      });
    }
    await queueEmail(tx, {
      key: `reimbursement:${id}:${input.status}`,
      to: claim.user.email,
      subject: `Reimbursement ${input.status.toLowerCase()}: ${claim.order.orderNumber}`,
      lines: [
        `Hi ${claim.user.firstName},`,
        "",
        `Your reimbursement of ₹${claim.amount.toFixed(2)} for order ${claim.order.orderNumber} is ${input.status.toLowerCase()}.`,
        ...(input.reference ? [`Reference: ${input.reference}`] : []),
        ...(input.note ? [`Note: ${input.note}`] : []),
      ],
    });
    return tx.reimbursement.findUniqueOrThrow({ where: { id }, include });
  });
}
