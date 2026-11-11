import type { Metadata } from "next";

import { ShopView, type ShopFilters } from "@/components/shop/ShopView";
import { getBrand } from "@/data/brands";
import { CATEGORY_LABEL } from "@/data/products";
import type { CategorySlug } from "@/types";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export async function generateMetadata({ searchParams }: PageProps<"/shop">): Promise<Metadata> {
  const category = one((await searchParams).category) as CategorySlug;
  return { title: `${CATEGORY_LABEL[category] ?? "Shop all products"} — DealBerg Select` };
}

export default async function ShopPage({ searchParams }: PageProps<"/shop">) {
  const sp = await searchParams;
  const category = one(sp.category);
  const initial: ShopFilters = {
    category: category in CATEGORY_LABEL ? (category as CategorySlug) : "all",
    brands: one(sp.brand).split(",").filter((b) => getBrand(b)),
    price: one(sp.price) || null,
    max: Number(one(sp.max)) || null,
    discount: Number(one(sp.discount)) || 0,
    sort: one(sp.sort) || "featured",
    q: one(sp.q),
  };

  // Remount when the URL is changed by a link (e.g. the navbar), so the filters start fresh.
  return <ShopView key={JSON.stringify(initial)} initial={initial} />;
}
