// Orders: checkout, history, cancellation and the fulfilment workflow.
import "server-only";

import { randomInt } from "node:crypto";

import type { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";
import type { OrderStatus, PaymentStatus } from "@/generated/prisma/enums";
import type { AuthUser } from "@/server/auth/guards";
import { prisma } from "@/server/db";
import { badRequest, conflict, notFound, paginate } from "@/server/http";
import type { listOrdersQuery, placeOrderSchema } from "@/server/validators/order";

import { getLiveProduct } from "@/server/catalog";

import { dec } from "./cart";
import { orderTotals, priceLine } from "./pricing";

// ───────────────────────── Shapes ─────────────────────────

export const orderDetailInclude = {
  items: { orderBy: { id: "asc" } },
  shippingAddress: true,
  user: { select: { id: true, firstName: true, lastName: true, email: true, organization: { select: { id: true, name: true } } } },
} satisfies Prisma.OrderInclude;

const orderListInclude = {
  items: {
    select: { productId: true, productName: true, sku: true, imageUrl: true, quantity: true, unitPrice: true, unitMrp: true, totalPrice: true },
    orderBy: { id: "asc" },
  },
  _count: { select: { items: true } },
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
 *   3. name/SKU/image/price/MRP/tax are snapshotted into order_items, so the order keeps
 *      showing what was bought even if the catalogue changes or drops the product later
 *   4. order + items are written, and the cart emptied, in ONE database transaction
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

  const lines = cart.map((line, i) => {
    const product = live[i]!;
    return {
      productId: line.productId,
      productName: product.name.slice(0, 200),
      sku: product.sku?.slice(0, 50) ?? null,
      imageUrl: product.image?.slice(0, 500) ?? null,
      unitMrp: dec(product.mrp),
      ...priceLine(dec(product.price), line.quantity, dec(product.taxRate)),
    };
  });

  return prisma.$transaction(async (tx) => {
    const order = await tx.order.create({
      data: {
        orderNumber: newOrderNumber(),
        userId: user.id,
        shippingAddressId: address.id,
        ...orderTotals(lines),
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
    return order;
  });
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
    ...(isAdmin && orgId && { user: { orgId } }),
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
  const order = await findOrder(actor, ref);
  if (!CUSTOMER_CANCELLABLE.includes(order.status)) {
    throw conflict(`This order is ${order.status.toLowerCase()} and can no longer be cancelled`);
  }
  return applyStatusChange(order.id, order.status, { status: "CANCELLED" });
}

/** SUPER_ADMIN moves an order through fulfilment and/or payment states. */
export async function changeOrderStatus(actor: AuthUser, ref: string, next: { status?: OrderStatus; paymentStatus?: PaymentStatus }) {
  const order = await findOrder(actor, ref);
  if (next.status && next.status !== order.status && !STATUS_FLOW[order.status].includes(next.status)) {
    throw conflict(`Can't move an order from ${order.status} to ${next.status}`, { allowed: STATUS_FLOW[order.status] });
  }
  if (next.paymentStatus && next.paymentStatus !== order.paymentStatus && !PAYMENT_FLOW[order.paymentStatus].includes(next.paymentStatus)) {
    throw conflict(`Can't move payment from ${order.paymentStatus} to ${next.paymentStatus}`, { allowed: PAYMENT_FLOW[order.paymentStatus] });
  }
  return applyStatusChange(order.id, order.status, next);
}

/**
 * Optimistic concurrency: the UPDATE only matches if the status is still what we read.
 * If an admin and the customer act at the same moment, one wins and the other gets a 409
 * instead of both "succeeding" (and stock being returned twice).
 */
async function applyStatusChange(id: bigint, expected: OrderStatus, next: { status?: OrderStatus; paymentStatus?: PaymentStatus }) {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.order.updateMany({ where: { id, status: expected }, data: next });
    if (count !== 1) throw conflict("This order was just updated by someone else. Reload and try again.");
    // Stock lives in the products API (read-only for us), so cancelling doesn't restock here.
    return tx.order.findUniqueOrThrow({ where: { id }, include: orderDetailInclude });
  });
}
