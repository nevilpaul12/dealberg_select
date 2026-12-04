// The catalogs an employee can see, for the home page, the catalog's own page and /api/me/catalogs.
// Which catalogs those are is decided in one place, getOfferBook (offers.ts), so what people see
// always matches the prices they get.
import "server-only";

import type { AuthUser } from "@/server/auth/guards";
import { getCatalog, toSummary, withOffer } from "@/server/catalog";
import { notFound } from "@/server/http";

import { usableCoupons } from "./coupon";
import type { OfferBook, VisibleCatalog } from "./offer-price";

async function toDto(c: VisibleCatalog, book: OfferBook, coupons: Awaited<ReturnType<typeof usableCoupons>>, page: number, size: number) {
  const { byId } = await getCatalog();
  // A product can leave the store while it's still in a catalog. In-stock products come first.
  const products = c.productIds.flatMap((id) => byId.get(id) ?? []).sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0));
  const coupon = coupons.find((k) => k.id === c.couponId);
  return {
    id: c.id,
    name: c.name,
    description: c.description,
    payer: c.payer,
    endsOn: c.endsAt && c.endsAt.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }),
    discountPercent: c.benefit === "DISCOUNT" ? c.percent : null,
    /** Only while this person can still use it. */
    coupon: coupon ? { code: coupon.code, discountPercent: coupon.discountPercent, maxDiscount: coupon.maxDiscount, minTotal: coupon.minTotal } : null,
    /** left = how many more this person can buy before the limit starts again. */
    limit: c.limit,
    productCount: products.length,
    products: products.slice(page * size, (page + 1) * size).map((p) => toSummary(withOffer(p, book))),
  };
}

const couponsFor = async (user: AuthUser | null, catalogs: VisibleCatalog[]) =>
  user?.organization ? usableCoupons({ id: user.id, orgId: user.organization.id }, catalogs.flatMap((c) => c.couponId ?? [])) : [];

/** Newest first. Catalogs with nothing in the store are left out. */
export async function listMyCatalogs(user: AuthUser | null, book: OfferBook, size = 12) {
  const coupons = await couponsFor(user, book.catalogs);
  const all = await Promise.all(book.catalogs.map((c) => toDto(c, book, coupons, 0, size)));
  return all.filter((c) => c.productCount > 0).sort((a, b) => (a.id < b.id ? 1 : -1));
}

/** One catalog, a page of products at a time. 404 if this person can't see it. */
export async function getMyCatalog(user: AuthUser | null, book: OfferBook, id: bigint, { page = 0, size = 48 } = {}) {
  const catalog = book.catalogs.find((c) => c.id === id);
  if (!catalog) throw notFound("Catalog");
  return toDto(catalog, book, await couponsFor(user, [catalog]), page, size);
}

export type MyCatalog = Awaited<ReturnType<typeof getMyCatalog>>;
