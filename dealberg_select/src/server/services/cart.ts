// The signed-in user's cart (the `cart` table: one row per product per user).
//
// Only the product id and quantity are stored. Names, images and prices are read from the
// catalogue snapshot each time, so the cart always shows current prices. The price is frozen
// only when an order is placed (order_items).
import "server-only";

import { Prisma } from "@/generated/prisma/client";
import type { AuthUser } from "@/server/auth/guards";
import { getProduct, toSummary } from "@/server/catalog";
import { prisma } from "@/server/db";
import { badRequest, conflict, notFound } from "@/server/http";
import type { Product } from "@/types";

import { FREE_DELIVERY_FROM, MAX_QTY_PER_LINE, orderTotals, priceLine } from "./pricing";

/** Why a cart line can't be bought right now. */
type LineIssue = "UNAVAILABLE" | "OUT_OF_STOCK" | "INSUFFICIENT_STOCK";

function lineIssue(product: Product | null, quantity: number): LineIssue | null {
  if (!product) return "UNAVAILABLE"; // removed from the catalogue
  if (product.stock <= 0) return "OUT_OF_STOCK";
  if (product.stock < quantity) return "INSUFFICIENT_STOCK";
  return null;
}

/** Catalogue numbers are display floats; maths on money uses exact Decimals. */
export const dec = (n: number) => new Prisma.Decimal(n.toFixed(2));

/**
 * The cart as the UI needs it. Problem lines are kept (and flagged) rather than silently
 * removed, so the shopper can see what changed; they're excluded from the totals.
 */
export async function getCart(user: AuthUser) {
  const rows = await prisma.cartItem.findMany({ where: { userId: user.id }, orderBy: { id: "asc" } });

  const items = await Promise.all(
    rows.map(async ({ productId, quantity }) => {
      const detail = await getProduct(productId.toString());
      const product = detail && toSummary(detail);
      const issue = lineIssue(product, quantity);
      const line = product ? priceLine(dec(product.price), quantity, dec(product.taxRate)) : null;
      return {
        productId,
        quantity,
        product,
        unitPrice: line?.unitPrice ?? dec(0),
        lineTotal: line?.totalPrice ?? dec(0),
        mrpTotal: product ? dec(product.mrp).mul(quantity) : dec(0),
        taxAmount: line?.taxAmount ?? dec(0),
        available: issue === null,
        issue,
      };
    }),
  );

  const buyable = items.filter((i) => i.available);
  const totals = orderTotals(buyable.map((i) => ({ totalPrice: i.lineTotal, taxAmount: i.taxAmount })));
  const mrpTotal = buyable.reduce((sum, i) => sum.add(i.mrpTotal), dec(0));

  return {
    items,
    summary: {
      itemCount: buyable.reduce((n, i) => n + i.quantity, 0),
      mrpTotal,
      ...totals,
      savings: mrpTotal.sub(totals.subTotal),
      freeDeliveryFrom: FREE_DELIVERY_FROM,
    },
    canCheckout: items.length > 0 && items.every((i) => i.available),
  };
}

/** A product that exists in this storefront's catalogue, or 404. */
async function catalogProduct(productId: bigint) {
  const product = await getProduct(productId.toString());
  if (!product) throw notFound("Product");
  return product;
}

function assertQuantity(product: Product, quantity: number) {
  if (quantity > MAX_QTY_PER_LINE) throw badRequest(`You can add at most ${MAX_QTY_PER_LINE} of an item`);
  if (product.stock <= 0) throw conflict("This item is out of stock", { available: 0 });
  if (quantity > product.stock) throw conflict(`Only ${product.stock} left in stock`, { available: product.stock });
}

/** Add to cart; if it's already there, increase the quantity. */
export async function addToCart(user: AuthUser, productId: bigint, quantity: number) {
  const product = await catalogProduct(productId);
  const existing = await prisma.cartItem.findUnique({ where: { userId_productId: { userId: user.id, productId } } });
  assertQuantity(product, (existing?.quantity ?? 0) + quantity);

  // upsert on the @@unique([userId, productId]) — Prisma names that key "userId_productId".
  await prisma.cartItem.upsert({
    where: { userId_productId: { userId: user.id, productId } },
    create: { userId: user.id, productId, quantity },
    update: { quantity: { increment: quantity } },
  });
  return getCart(user);
}

export async function setCartQuantity(user: AuthUser, productId: bigint, quantity: number) {
  const existing = await prisma.cartItem.findUnique({ where: { userId_productId: { userId: user.id, productId } } });
  if (!existing) throw notFound("Cart item");
  assertQuantity(await catalogProduct(productId), quantity);
  await prisma.cartItem.update({ where: { id: existing.id }, data: { quantity } });
  return getCart(user);
}

export async function removeFromCart(user: AuthUser, productId: bigint) {
  const { count } = await prisma.cartItem.deleteMany({ where: { userId: user.id, productId } });
  if (!count) throw notFound("Cart item");
  return getCart(user);
}

export async function clearCart(user: AuthUser) {
  await prisma.cartItem.deleteMany({ where: { userId: user.id } });
  return getCart(user);
}
