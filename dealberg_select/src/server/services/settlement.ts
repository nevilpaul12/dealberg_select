// What happens to the money when an order is placed and when its status changes.
// Everything here runs inside the caller's transaction, with the employee's row locked, so the
// ledger and wallet can never disagree with the orders.
import "server-only";

import { Prisma } from "@/generated/prisma/client";
import type { ByodMode, Payer } from "@/generated/prisma/enums";

import { walletBalance } from "./wallet";

const { Decimal } = Prisma;
type Money = Prisma.Decimal;
type Tx = Prisma.TransactionClient;

export type SettledOrder = Prisma.OrderGetPayload<{ include: { items: { include: { catalog: { select: { orgId: true } }; coupon: { select: { orgId: true } } } } } }>;

const OVER = ["CANCELLED", "RETURNED"];
const isOver = (o: Pick<SettledOrder, "status">) => OVER.includes(o.status);
const isEarned = (o: Pick<SettledOrder, "status" | "paymentStatus">) => o.status === "DELIVERED" && o.paymentStatus === "PAID";

/** The part of the order paid with real money. */
export const payable = (o: Pick<SettledOrder, "totalAmount" | "walletUsed">) => o.totalAmount.sub(o.walletUsed);

/** What the company pays back for a BYOD order. Delivery charges aren't reimbursed. */
export function reimbursementAmount(subTotal: Money, mode: ByodMode, value: Money | null) {
  if (mode === "FULL") return subTotal;
  if (mode === "MAX_AMOUNT") return Decimal.min(subTotal, value!);
  if (mode === "PERCENT") return subTotal.mul(value!).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  return new Decimal(0);
}

export async function recordPlacement(tx: Tx, order: SettledOrder) {
  const who = { orgId: order.orgId, userId: order.userId, orderId: order.id };
  const rows: Prisma.LedgerEntryCreateManyInput[] = [{ ...who, key: `purchase:${order.id}`, type: "PURCHASE", payer: "EMPLOYEE", amount: order.totalAmount }];
  for (const item of order.items) {
    const discount = (item.listPrice ?? item.unitPrice).sub(item.unitPrice).mul(item.quantity);
    if (discount.lte(0)) continue;
    // A company's catalog or coupon is paid by the company; DealBerg's, and price challenges, by DealBerg.
    // With a coupon, the coupon gave the discount, whichever catalog the product was bought from.
    const payer: Payer = (item.coupon ?? item.catalog)?.orgId ? "COMPANY" : "DEALBERG";
    rows.push({ ...who, key: `discount:${item.id}`, type: "DISCOUNT", payer, amount: discount });
  }
  await tx.ledgerEntry.createMany({ data: rows });
  if (order.walletUsed.gt(0)) {
    await tx.walletEntry.create({ data: { key: `redeem:${order.id}`, type: "REDEEMED", amount: order.walletUsed.neg(), userId: order.userId, orderId: order.id } });
  }
}

/** Call after every status or payment change, with the order before and after it. */
export async function settleChange(tx: Tx, before: SettledOrder, after: SettledOrder) {
  if (isOver(after) && !isOver(before)) return undo(tx, after);
  // A payment that arrives after the order was cancelled has to go back.
  if (isOver(after) && after.paymentStatus === "PAID" && before.paymentStatus !== "PAID") {
    await tx.order.update({ where: { id: after.id }, data: { refundDue: payable(after) } });
    return;
  }
  if (isEarned(after) && !isEarned(before)) await earn(tx, after);
}

/** Delivered AND paid: give cashback, and open a BYOD claim. */
async function earn(tx: Tx, order: SettledOrder) {
  const byPayer = new Map<Payer, Money>();
  for (const i of order.items) {
    if (i.cashbackPayer) byPayer.set(i.cashbackPayer, (byPayer.get(i.cashbackPayer) ?? new Decimal(0)).add(i.cashbackAmount));
  }
  let total = new Decimal(0);
  for (const [payer, amount] of byPayer) {
    total = total.add(amount);
    await tx.ledgerEntry.create({ data: { key: `cashback:${order.id}:${payer}`, type: "CASHBACK", payer, amount, orgId: order.orgId, userId: order.userId, orderId: order.id } });
  }
  if (total.gt(0)) {
    await tx.walletEntry.create({ data: { key: `earn:${order.id}`, type: "EARNED", amount: total, userId: order.userId, orderId: order.id } });
  }

  if (order.purchaseType === "BYOD" && order.orgId && order.byodMode) {
    await tx.reimbursement.create({
      data: { orderId: order.id, userId: order.userId, orgId: order.orgId, amount: reimbursementAmount(order.subTotal, order.byodMode, order.byodValue) },
    });
  }
}

/** Cancelled or returned: reverse everything, and work out the refund. */
async function undo(tx: Tx, order: SettledOrder) {
  // Reimbursements aren't reversed here: the company paid those itself (see RECOVERY_DUE below).
  const entries = await tx.ledgerEntry.findMany({ where: { orderId: order.id, type: { not: "REIMBURSEMENT" }, NOT: { key: { startsWith: "rev:" } } } });
  await tx.ledgerEntry.createMany({
    data: entries.map((e) => ({ key: `rev:${e.id}`, type: e.type, payer: e.payer, amount: e.amount.neg(), orgId: e.orgId, userId: e.userId, orderId: e.orderId })),
  });

  const who = { userId: order.userId, orderId: order.id };
  const earned = await tx.walletEntry.findUnique({ where: { key: `earn:${order.id}` } });
  if (order.walletUsed.gt(0)) await tx.walletEntry.create({ data: { ...who, key: `restore:${order.id}`, type: "RESTORED", amount: order.walletUsed } });
  if (earned) await tx.walletEntry.create({ data: { ...who, key: `unearn:${order.id}`, type: "REVERSED", amount: earned.amount.neg() } });

  if (order.paymentStatus === "PAID") {
    let refund = payable(order);
    // If the cashback was already spent, the balance is now below zero: take it from the refund instead.
    const balance = await walletBalance(order.userId, tx);
    if (earned && balance.lt(0)) {
      const short = Decimal.min(balance.neg(), earned.amount, refund);
      refund = refund.sub(short);
      await tx.walletEntry.create({ data: { ...who, key: `offset:${order.id}`, type: "RESTORED", amount: short } });
    }
    await tx.order.update({ where: { id: order.id }, data: { refundDue: refund } });
  }

  await tx.reimbursement.updateMany({ where: { orderId: order.id, status: { in: ["REQUESTED", "APPROVED"] } }, data: { status: "CANCELLED" } });
  await tx.reimbursement.updateMany({ where: { orderId: order.id, status: "PAID" }, data: { status: "RECOVERY_DUE" } });
}
