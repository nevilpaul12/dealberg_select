import type { Metadata } from "next";

import { CheckoutView } from "@/components/checkout/CheckoutView";
import { snapshotOf } from "@/lib/cart-summary";
import { clampQty } from "@/lib/pricing";
import { getProduct, toSummary } from "@/server/catalog";

export const metadata: Metadata = {
  title: "Checkout — DealBerg Select",
};

export default async function CheckoutPage({ searchParams }: PageProps<"/checkout">) {
  const { buy, qty } = await searchParams;
  // "Order now" from a product page checks out that single product without touching the cart.
  const detail = typeof buy === "string" ? await getProduct(buy) : null;
  const product = detail && toSummary(detail);
  const buyNow = product ? { product: snapshotOf(product), qty: Math.min(clampQty(product, Number(qty)), Math.max(product.stock, 1)) } : undefined;
  return <CheckoutView buyNow={buyNow} />;
}
