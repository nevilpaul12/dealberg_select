import type { Product } from "@/types";

/** One fixed price per item, whatever the quantity. */
export const unitPrice = (product: Product) => product.price;

export const MAX_QTY = 99;

export const clampQty = (_product: Product, qty: number) =>
  Math.min(MAX_QTY, Math.max(1, Math.floor(Number.isFinite(qty) ? qty : 1)));
