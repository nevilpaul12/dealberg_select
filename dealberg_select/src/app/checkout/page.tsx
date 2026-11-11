import type { Metadata } from "next";

import { CheckoutView } from "@/components/checkout/CheckoutView";
import { getProduct } from "@/data/products";
import { clampQty } from "@/lib/pricing";

export const metadata: Metadata = {
  title: "Checkout — DealBerg Select",
};

export default async function CheckoutPage({ searchParams }: PageProps<"/checkout">) {
  const { buy, qty } = await searchParams;
  // "Order now" from a product page checks out that single product without touching the cart.
  const product = typeof buy === "string" ? getProduct(buy) : undefined;
  const buyNow = product ? { productId: product.id, qty: clampQty(product, Number(qty)) } : undefined;

  return <CheckoutView buyNow={buyNow} />;
}
