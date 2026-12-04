// Orders: checkout, history, cancellation and the fulfilment workflow.
import "server-only";

import { randomInt } from "node:crypto";

import type { z } from "zod";

import { Prisma } from "@/generated/prisma/client";
import type { OrderStatus, PaymentStatus } from "@/generated/prisma/enums";
import type { AuthUser } from "@/server/auth/guards";
import { prisma } from "@/server/db";
import { badRequest, conflict, notFound, paginate } from "@/server/http";
import type { listOrdersQuery, placeOrderSchema } from "@/server/validators/order";

import { getLiveProduct } from "@/server/catalog";

import { dec } from "./cart";
import { cashbackFor } from "./cashback";
import { assertCouponMinimum, COUPON_INVALID, COUPON_NO_USE } from "./coupon";
import { queueEmail } from "./email";
import { earnsThrough, emptyBook, priceLines } from "./offer-price";
import { getOfferBook } from "./offers";
import { orderTotals, priceLine } from "./pricing";
import { recordPlacement, settleChange } from "./settlement";
import { walletBalance } from "./wallet";

// ───────────────────────── Shapes ─────────────────────────

export const orderDetailInclude = {
  items: { orderBy: { id: "asc" }, include: { catalog: { select: { id: true, name: true, orgId: true } }, coupon: { select: { id: true, name: true, code: true, orgId: true } } } },
  shippingAddress: true,
  reimbursement: { select: { status: true, amount: true, reference: true, note: true } },
  user: { select: { id: true, firstName: true, lastName: true, email: true, organization: { select: { id: true, name: true } } } },
} satisfies Prisma.OrderInclude;

const orderListInclude = {
  items: {
    select: { productId: true, productName: true, sku: true, imageUrl: true, quantity: true, unitPrice: true, unitMrp: true, totalPrice: true },
    orderBy: { id: "asc" },
  },
  _count: { select: { items: true } },
  // Who ordered, and for which company, so admin lists can show it without a call per row.
  user: { select: { id: true, firstName: true, lastName: true, email: true, organization: { select: { id: true, name: true } } } },
} satisfies Prisma.OrderInclude;

// ───────────────────────── Workflow ─────────────────────────

/** Fulfilment state machine. CANCELLED and RETURNED are final. */
const STATUS_FLOW: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: ["RETURNED"],
  CANCELLED: [],
  RETURNED: [],
};

const PAYMENT_FLOW: Record<PaymentStatus, PaymentStatus[]> = {
  PENDING: ["PAID", "FAILED"],
  FAILED: ["PAID", "PENDING"], // customer retries
  PAID: ["REFUNDED"],
  REFUNDED: [],
};

/** Customers can cancel on their own until the warehouse starts work. */
const CUSTOMER_CANCELLABLE: OrderStatus[] = ["PENDING", "CONFIRMED"];

// ───────────────────────── Helpers ─────────────────────────

/** "DBS-20261123-7KQ2M": date (India time) + 5 random chars, skipping look-alikes (0/O, 1/I). */
function newOrderNumber() {
  const date = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).replaceAll("-", "");
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const suffix = Array.from({ length: 5 }, () => alphabet[randomInt(alphabet.length)]).join("");
  return `DBS-${date}-${suffix}`;
}

/** Customers see only their own orders; SUPER_ADMIN sees all. */
const orderScope = (actor: AuthUser): Prisma.OrderWhereInput => (actor.role === "SUPER_ADMIN" ? {} : { userId: actor.id });

/** The URL can use the numeric id ("/api/orders/42") or the order number ("/api/orders/DBS-20261123-7KQ2M"). */
const orderRef = (ref: string): Prisma.OrderWhereInput => (/^\d{1,19}$/.test(ref) ? { id: BigInt(ref) } : { orderNumber: ref.toUpperCase() });

async function findOrder(actor: AuthUser, ref: string) {
  const order = await prisma.order.findFirst({ where: { ...orderRef(ref), ...orderScope(actor) }, include: orderDetailInclude });
  if (!order) throw notFound("Order");
  return order;
}

// ───────────────────────── Checkout ─────────────────────────

/**
 * Turns the user's cart (or "buy now" items) into an order.
 *
 *   1. delivery address must be the user's own
 *   2. every product is re-read LIVE from the products API: current price, stock, still sold
 *   3. the person's offers are applied, and purchase limits checked, with their row locked
 *   4. name/SKU/image/price/MRP/tax are snapshotted into order_items, so the order keeps
 *      showing what was bought even if the catalogue changes or drops the product later
 *   5. wallet money is used if asked for, and the cashback the order will earn is worked out
 *   6. order + items are written, and the cart emptied, in ONE database transaction
 *
 * Stock is CHECKED but not decremented here: the products API is read-only for us, so the
 * catalogue system must account for orders on its side.
 */
export async function placeOrder(user: AuthUser, input: z.output<typeof placeOrderSchema>) {
  const address = await prisma.address.findFirst({ where: { id: input.shippingAddressId, userId: user.id } });
  if (!address) throw badRequest("Choose one of your saved delivery addresses", [{ field: "shippingAddressId", message: "Not found" }]);

  // What's being bought: the cart, or (buy now) exactly the items sent (repeats merged).
  const cart = input.items
    ? [...input.items.reduce((m, i) => m.set(i.productId, (m.get(i.productId) ?? 0) + i.quantity), new Map<bigint, number>())].map(
        ([productId, quantity]) => ({ id: null as bigint | null, productId, quantity }),
      )
    : await prisma.cartItem.findMany({ where: { userId: user.id }, orderBy: { id: "asc" } });
  if (cart.length === 0) throw badRequest("Your cart is empty");

  // Network calls happen BEFORE the transaction, so it never sits open waiting on the API.
  const live = await Promise.all(cart.map((line) => getLiveProduct(line.productId.toString())));

  const problems = cart.flatMap((line, i) => {
    const product = live[i];
    if (!product) return [{ productId: line.productId, issue: "UNAVAILABLE" }];
    if (product.stock < line.quantity) return [{ productId: line.productId, name: product.name, issue: "INSUFFICIENT_STOCK", available: product.stock }];
    return [];
  });
  if (problems.length) throw conflict("Some items in your cart need attention", { items: problems });

  return prisma.$transaction(async (tx) => {
    // Lock this person's row: a second checkout by the same person waits here until the first is
    // saved, then counts it. Without this, two orders at once could each see "1 left" and both pass.
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${user.id} FOR UPDATE`;

    // BYOD: the employee pays the full member price (no offers, wallet or cashback) and the company
    // reimburses them later, under the rule in force right now.
    const byod = input.byod ? await byodRule(tx, user) : null;
    if (byod && input.couponCode) throw badRequest("Coupons can't be used on a bring-your-own-device order");
    if (input.couponCode && !user.organization) throw badRequest(COUPON_INVALID);
    if (byod && input.walletAmount) throw badRequest("Wallet money can't be used on a bring-your-own-device order");

    const book = byod ? emptyBook() : await getOfferBook(user, tx, new Date(), input.couponCode);
    const toPrice = cart.map((line, i) => ({ productId: line.productId.toString(), memberPrice: dec(live[i]!.price), quantity: line.quantity }));
    assertCouponMinimum(toPrice, book);
    const prices = priceLines(toPrice, book);

    // Never place an order at a price the shopper didn't expect: a coupon that does nothing is an error.
    if (input.couponCode && !prices.some((p) => p.offer?.couponId)) throw conflict(COUPON_NO_USE);

    const over = cart.flatMap((line, i) => {
      const { short, left, offer, catalog } = prices[i];
      return short ? [{ productId: line.productId, name: live[i]!.name, issue: "LIMIT_EXCEEDED", available: left, offer: (offer ?? catalog)!.catalogName }] : [];
    });
    if (over.length) {
      const { name, available, offer } = over[0];
      throw conflict(
        available === 0
          ? `You've reached your limit for ${offer}, so ${name} can't be ordered now. Please remove it.`
          : `You can buy only ${available} more of ${name} with ${offer}. Please lower the quantity.`,
        { items: over },
      );
    }

    const priced = cart.map((line, i) => {
      const product = live[i]!;
      const { unitPrice, listPrice, offer, catalog } = prices[i];
      return {
        productId: line.productId,
        productName: product.name.slice(0, 200),
        sku: product.sku?.slice(0, 50) ?? null,
        imageUrl: product.image?.slice(0, 500) ?? null,
        unitMrp: dec(product.mrp),
        listPrice,
        catalogId: catalog?.catalogId ?? null,
        priceChallengeId: offer?.challengeId ?? null,
        couponId: offer?.couponId ?? null,
        ...priceLine(unitPrice, line.quantity, dec(product.taxRate)),
      };
    });
    const totals = orderTotals(priced);
    if (input.expectedTotal !== undefined && !totals.totalAmount.eq(input.expectedTotal)) {
      throw conflict(`The total is now ₹${totals.totalAmount.toFixed(2)}. Please review it and place the order again.`, { total: totals.totalAmount.toFixed(2) });
    }

    const walletUsed = new Prisma.Decimal(input.walletAmount ?? 0);
    if (walletUsed.gt(totals.totalAmount)) throw badRequest("You can't use more from your wallet than the order total");
    if (walletUsed.gt(0) && walletUsed.gt(await walletBalance(user.id, tx))) {
      throw conflict("Your wallet balance changed. Please review it and place the order again.");
    }
    const toPay = totals.totalAmount.sub(walletUsed);
    const cashback = cashbackFor(
      priced.map((l, i) => ({ totalPrice: l.totalPrice, offer: earnsThrough(prices[i]) })),
      book.companyCashback,
      totals.totalAmount.gt(0) ? toPay.div(totals.totalAmount) : new Prisma.Decimal(0),
    );
    const lines = priced.map((l, i) => ({ ...l, cashbackAmount: cashback[i].amount, cashbackPayer: cashback[i].payer }));

    const order = await tx.order.create({
      data: {
        orderNumber: newOrderNumber(),
        userId: user.id,
        orgId: user.organization?.id ?? null,
        purchaseType: byod ? "BYOD" : "STANDARD",
        byodMode: byod?.mode,
        byodValue: byod?.value,
        walletUsed,
        // Nothing left to collect: the wallet covered it all.
        ...(toPay.isZero() && { paymentStatus: "PAID" as const }),
        shippingAddressId: address.id,
        ...totals,
        paymentMethod: input.paymentMethod,
        notes: input.notes,
        items: { create: lines },
      },
      include: orderDetailInclude,
    });

    if (!input.items) {
      // If the same cart is submitted twice at once, the second transaction waits here for the
      // first, then finds the rows already gone (count 0) and rolls back. One order, not two.
      const ids = cart.flatMap((c) => (c.id === null ? [] : [c.id]));
      const { count } = await tx.cartItem.deleteMany({ where: { id: { in: ids } } });
      if (count !== cart.length) throw conflict("Your cart changed while placing the order. Please review it and try again.");
    }

    await recordPlacement(tx, order);
    await queueEmail(tx, {
      key: `order:${order.id}:PLACED`,
      to: user.email,
      subject: `Order ${order.orderNumber} received`,
      lines: [
        `Hi ${user.firstName},`,
        "",
        "We've received your order:",
        ...order.items.map((i) => `- ${i.quantity} x ${i.productName}: ₹${i.totalPrice.toFixed(2)}`),
        ...(order.shippingCharge.gt(0) ? [`Delivery: ₹${order.shippingCharge.toFixed(2)}`] : []),
        `Total: ₹${order.totalAmount.toFixed(2)}`,
        ...(walletUsed.gt(0) ? [`Paid from your wallet: ₹${walletUsed.toFixed(2)}`, `To pay: ₹${toPay.toFixed(2)}`] : []),
        "",
        "This is an order confirmation, not a tax invoice.",
      ],
    });
    return order;
  });
}

/** The company's BYOD rule, or a 400 if it has none. */
async function byodRule(tx: Prisma.TransactionClient, user: AuthUser) {
  const org = user.organization && (await tx.organization.findUnique({ where: { id: user.organization.id }, select: { byodMode: true, byodValue: true } }));
  if (!org || org.byodMode === "OFF") throw badRequest("Your company hasn't turned on bring your own device");
  return { mode: org.byodMode, value: org.byodValue };
}

// ───────────────────────── Reading ─────────────────────────

export async function listOrders(actor: AuthUser, query: z.output<typeof listOrdersQuery>) {
  const { status, paymentStatus, q, from, to, userId, orgId, ...page } = query;
  const isAdmin = actor.role === "SUPER_ADMIN";
  const where: Prisma.OrderWhereInput = {
    ...(status && { status }),
    ...(paymentStatus && { paymentStatus }),
    ...(q && { orderNumber: { contains: q.toUpperCase() } }),
    ...((from || to) && {
      placedAt: {
        ...(from && { gte: new Date(`${from}T00:00:00+05:30`) }),
        ...(to && { lte: new Date(`${to}T23:59:59.999+05:30`) }),
      },
    }),
    ...(isAdmin && userId && { userId }),
    ...(isAdmin && orgId && { orgId }),
    ...orderScope(actor), // last: customers can't widen their scope with filters
  };
  const { skip, take, meta } = paginate(page);
  const [orders, total] = await Promise.all([
    prisma.order.findMany({ where, include: orderListInclude, orderBy: { placedAt: "desc" }, skip, take }),
    prisma.order.count({ where }),
  ]);
  return { orders, meta: meta(total) };
}

export const getOrder = findOrder;

// ───────────────────────── Changes ─────────────────────────

/** Customer cancels their own order (only before processing starts). */
export async function cancelOrder(actor: AuthUser, ref: string) {
  const { id } = await findOrder(actor, ref);
  return changeOrder(id, (order) => {
    if (!CUSTOMER_CANCELLABLE.includes(order.status)) {
      throw conflict(`This order is ${order.status.toLowerCase()} and can no longer be cancelled`);
    }
    return { status: "CANCELLED" };
  });
}

type OrderPatch = { status?: OrderStatus; paymentStatus?: PaymentStatus; carrier?: string | null; trackingNumber?: string | null; trackingUrl?: string | null };

/** SUPER_ADMIN moves an order through fulfilment and/or payment states, and records its tracking. */
export async function changeOrderStatus(actor: AuthUser, ref: string, next: OrderPatch) {
  const { id } = await findOrder(actor, ref);
  return changeOrder(id, (order) => {
    if (next.status && next.status !== order.status && !STATUS_FLOW[order.status].includes(next.status)) {
      throw conflict(`Can't move an order from ${order.status} to ${next.status}`, { allowed: STATUS_FLOW[order.status] });
    }
    if (next.paymentStatus && next.paymentStatus !== order.paymentStatus && !PAYMENT_FLOW[order.paymentStatus].includes(next.paymentStatus)) {
      throw conflict(`Can't move payment from ${order.paymentStatus} to ${next.paymentStatus}`, { allowed: PAYMENT_FLOW[order.paymentStatus] });
    }
    return next;
  });
}

const STATUS_EMAIL: Partial<Record<OrderStatus, string>> = {
  CONFIRMED: "is confirmed",
  SHIPPED: "is on its way",
  DELIVERED: "has been delivered",
  CANCELLED: "has been cancelled",
  RETURNED: "has been returned",
};

/**
 * Locks the buyer, then the order, and only then reads it: `decide` always sees the current status.
 * If two people act at once, the second waits and then gets a 409 if its change no longer fits.
 * The money side (ledger, wallet, refund, reimbursement) happens in the same transaction.
 */
async function changeOrder(id: bigint, decide: (order: { status: OrderStatus; paymentStatus: PaymentStatus }) => OrderPatch) {
  const { userId } = await prisma.order.findUniqueOrThrow({ where: { id }, select: { userId: true } });
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM orders WHERE id = ${id} FOR UPDATE`;
    const before = await tx.order.findUniqueOrThrow({ where: { id }, include: orderDetailInclude });
    const after = await tx.order.update({ where: { id }, data: decide(before), include: orderDetailInclude });
    await settleChange(tx, before, after);

    const result = await tx.order.findUniqueOrThrow({ where: { id }, include: orderDetailInclude });
    const text = STATUS_EMAIL[after.status];
    if (text && after.status !== before.status) {
      await queueEmail(tx, {
        key: `order:${id}:${after.status}`,
        to: result.user.email,
        subject: `Order ${result.orderNumber} ${text}`,
        lines: [
          `Hi ${result.user.firstName},`,
          "",
          `Your order ${result.orderNumber} ${text}.`,
          ...(after.status === "SHIPPED" && result.trackingNumber ? [`Tracking: ${[result.carrier, result.trackingNumber, result.trackingUrl].filter(Boolean).join(" · ")}`] : []),
          ...(result.refundDue?.gt(0) ? [`Refund to come: ₹${result.refundDue.toFixed(2)}`] : []),
        ],
      });
    }
    // Stock lives in the products API (read-only for us), so cancelling doesn't restock here.
    return result;
  });
}
