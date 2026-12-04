// /shop — Server Component. Reads the filters from the URL, runs the first catalogue query on
// the server, and hands the results to <ShopView> (a Client Component) for interaction.
import type { Metadata } from "next";

import { ShopView } from "@/components/shop/ShopView";
import { apiQuery, PAGE_SIZE, PRICE_RANGES, type ShopFilters } from "@/lib/shop-filters";
import { getCurrentUser } from "@/server/auth/guards";
import { findCategory, getSuperCategories, queryProducts } from "@/server/catalog";
import { getOfferBook } from "@/server/services/offers";
import { productQuerySchema, toCatalogQuery } from "@/server/validators/catalog";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

async function filtersFrom(sp: Awaited<PageProps<"/shop">["searchParams"]>): Promise<ShopFilters> {
  const supers = await getSuperCategories();
  const categoryId = one(sp.category);
  const found = categoryId ? await findCategory(categoryId) : null;
  const superId = found?.superCategory.id ?? (supers.some((s) => s.id === one(sp.super)) ? one(sp.super) : "all");
  return {
    super: superId,
    category: found?.category.id ?? null,
    brands: one(sp.brand).split(",").filter((b) => /^\d+$/.test(b)),
    price: PRICE_RANGES.some((r) => r.id === one(sp.price)) ? one(sp.price) : null,
    max: Number(one(sp.max)) || null,
    discount: Number(one(sp.discount)) || 0,
    sort: one(sp.sort) || "featured",
    q: one(sp.q),
  };
}

export async function generateMetadata({ searchParams }: PageProps<"/shop">): Promise<Metadata> {
  const sp = await searchParams;
  const found = one(sp.category) ? await findCategory(one(sp.category)) : null;
  const sup = (await getSuperCategories()).find((s) => s.id === one(sp.super));
  return { title: `${found?.category.name ?? sup?.name ?? "Shop all products"} — DealBerg Select` };
}

export default async function ShopPage({ searchParams }: PageProps<"/shop">) {
  const initial = await filtersFrom(await searchParams);
  // Same query the browser will send later, run directly on the server for the first paint.
  const query = productQuerySchema.parse(Object.fromEntries(new URLSearchParams(apiQuery(initial))));
  const me = await getCurrentUser();
  const book = await getOfferBook(me);
  const [initialData, superCategories] = await Promise.all([queryProducts({ ...toCatalogQuery(query), size: PAGE_SIZE }, book), getSuperCategories()]);

  // Remount when the URL is changed by a link (e.g. the navbar), so the filters start fresh,
  // and when someone signs in or out, so the prices are theirs.
  return <ShopView key={`${me?.id ?? "guest"}:${JSON.stringify(initial)}`} initial={initial} initialData={initialData} superCategories={superCategories} />;
}
