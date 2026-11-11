import { getProduct } from "@/data/products";
import { unitPrice } from "@/lib/pricing";
import type { Product } from "@/types";

export const FREE_DELIVERY_FROM = 499;
export const DELIVERY_FEE = 49;

export type SummaryLine = {
  product: Product;
  qty: number;
  /** Price paid per item: the user's approved challenge price when there is one. */
  unitPrice: number;
  /** Regular catalogue price per item. */
  listPrice: number;
  lineTotal: number;
  mrpTotal: number;
};

export type Summary = {
  lines: SummaryLine[];
  units: number;
  mrpTotal: number;
  subtotal: number;
  savings: number;
  delivery: number;
  total: number;
};

export function summarize(
  entries: { productId: string; qty: number }[],
  approved: Record<string, number> = {}
): Summary {
  const lines = entries.flatMap((e): SummaryLine[] => {
    const product = getProduct(e.productId);
    if (!product) return [];
    const listPrice = unitPrice(product);
    const price = Math.min(listPrice, approved[product.id] ?? listPrice);
    return [{ product, qty: e.qty, unitPrice: price, listPrice, lineTotal: price * e.qty, mrpTotal: product.mrp * e.qty }];
  });
  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  const mrpTotal = lines.reduce((s, l) => s + l.mrpTotal, 0);
  const delivery = lines.length === 0 || subtotal >= FREE_DELIVERY_FROM ? 0 : DELIVERY_FEE;
  return {
    lines,
    units: lines.reduce((s, l) => s + l.qty, 0),
    mrpTotal,
    subtotal,
    savings: mrpTotal - subtotal,
    delivery,
    total: subtotal + delivery,
  };
}
