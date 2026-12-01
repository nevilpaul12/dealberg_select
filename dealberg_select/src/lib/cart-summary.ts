import type { ApiCart, ApiCartIssue } from "@/lib/api";
import type { Product } from "@/types";

// Same rules as the backend (src/server/services/pricing.ts). For signed-in users the
// server's numbers are used as-is; this local maths only prices a guest's cart.
export const FREE_DELIVERY_FROM = 499;
export const DELIVERY_FEE = 49;

/** What a guest's cart remembers about a product (there's no local catalogue to look it up in). */
export type ProductSnapshot = Pick<Product, "id" | "name" | "image" | "price" | "mrp"> & {
  brandName?: string;
  categoryLabel?: string;
};

export const snapshotOf = (p: Product): ProductSnapshot => ({
  id: p.id,
  name: p.name,
  image: p.image,
  price: p.price,
  mrp: p.mrp,
  brandName: p.brand?.name,
  categoryLabel: p.category.name,
});

/** One cart line, ready to render — whether it came from the server or the guest cart. */
export type SummaryLine = {
  /** Catalogue product id (also the React key). */
  key: string;
  productId: string;
  name: string;
  image: string | null;
  href: string;
  brandName?: string;
  categoryLabel?: string;
  qty: number;
  unitPrice: number;
  mrp: number;
  lineTotal: number;
  mrpTotal: number;
  /** Why this line can't be bought right now (server carts only). */
  issue: ApiCartIssue | null;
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

/** Guest cart (prices remembered from when the item was added; the server re-prices at sign-in). */
export function summarize(entries: { product: ProductSnapshot; qty: number }[]): Summary {
  const lines = entries.map(({ product: p, qty }): SummaryLine => ({
    key: p.id,
    productId: p.id,
    name: p.name,
    image: p.image,
    href: `/product/${p.id}`,
    brandName: p.brandName,
    categoryLabel: p.categoryLabel,
    qty,
    unitPrice: p.price,
    mrp: p.mrp,
    lineTotal: p.price * qty,
    mrpTotal: p.mrp * qty,
    issue: null,
  }));
  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  const mrpTotal = lines.reduce((s, l) => s + l.mrpTotal, 0);
  const delivery = lines.length === 0 || subtotal >= FREE_DELIVERY_FROM ? 0 : DELIVERY_FEE;
  return { lines, units: lines.reduce((s, l) => s + l.qty, 0), mrpTotal, subtotal, savings: mrpTotal - subtotal, delivery, total: subtotal + delivery };
}

/** Signed-in cart: the server already did the maths; just reshape it. */
export function fromServerCart(cart: ApiCart): Summary {
  const lines = cart.items.map(
    (item): SummaryLine => ({
      key: item.productId,
      productId: item.productId,
      name: item.product?.name ?? "Product no longer available",
      image: item.product?.image ?? null,
      href: `/product/${item.productId}`,
      brandName: item.product?.brand?.name,
      categoryLabel: item.product?.category.name,
      qty: item.quantity,
      unitPrice: Number(item.unitPrice),
      mrp: item.product?.mrp ?? Number(item.unitPrice),
      lineTotal: Number(item.lineTotal),
      mrpTotal: Number(item.mrpTotal),
      issue: item.issue,
    }),
  );
  const s = cart.summary;
  return {
    lines,
    units: s.itemCount,
    mrpTotal: Number(s.mrpTotal),
    subtotal: Number(s.subTotal),
    savings: Number(s.savings),
    delivery: Number(s.shippingCharge),
    total: Number(s.totalAmount),
  };
}
