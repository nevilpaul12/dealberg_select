import type { Metadata } from "next";

import { CheckoutView } from "@/components/checkout/CheckoutView";
import { snapshotOf } from "@/lib/cart-summary";
import { clampQty } from "@/lib/pricing";
import { getCurrentUser } from "@/server/auth/guards";
import { getProduct, toSummary } from "@/server/catalog";
import { prisma } from "@/server/db";
import { priceCart } from "@/server/services/cart";
import { getOfferBook } from "@/server/services/offers";
import { walletBalance } from "@/server/services/wallet";

export const metadata: Metadata = {
  title: "Checkout — DealBerg Select",
};

export default async function CheckoutPage({ searchParams }: PageProps<"/checkout">) {
  const { buy, qty } = await searchParams;
  const me = await getCurrentUser();
  // "Order now" from a product page checks out that single product without touching the cart.
  const detail = typeof buy === "string" ? await getProduct(buy, await getOfferBook(me)) : null;
  const product = detail && toSummary(detail);
  const item = product ? { product: snapshotOf(product), qty: Math.min(clampQty(product, Number(qty)), Math.max(product.stock, 1)) } : undefined;

  // The cashback "buy now" would earn. The cart already knows its own.
  const buyNow = item && {
    ...item,
    cashback: me ? (await priceCart(me, [{ productId: BigInt(item.product.id), quantity: item.qty }])).summary.cashback.toNumber() : 0,
  };

  const [balance, org] = await Promise.all([
    me ? walletBalance(me.id) : null,
    me?.organization ? prisma.organization.findUnique({ where: { id: me.organization.id }, select: { byodMode: true, byodValue: true } }) : null,
  ]);
  return (
    <CheckoutView
      buyNow={buyNow}
      walletBalance={Math.max(0, balance?.toNumber() ?? 0)}
      byod={org && org.byodMode !== "OFF" ? { mode: org.byodMode, value: org.byodValue?.toNumber() ?? null } : null}
    />
  );
}
