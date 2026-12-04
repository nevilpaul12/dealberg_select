// The storefront's catalogue: products, categories and brands from the DealBerg products API,
// normalised and kept in memory for a few minutes.
//
// Why an in-memory snapshot instead of calling the API on every page view?
//   - The API returns plain lists (no totals, no sorting, no text search), so filtering,
//     sorting, counting and search have to happen on our side anyway.
//   - ~1,500 products is small enough to hold in memory and answer queries instantly.
// Freshness: the snapshot is rebuilt every 5 minutes ("stale-while-revalidate": visitors keep
// getting the previous snapshot while a new one loads). Checkout never trusts the snapshot —
// it re-reads each product live (see getLiveProduct).
import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { bestOffer, type OfferBook } from "@/server/services/offer-price";
import type { CatalogBrand, CatalogCategory, CatalogSuperCategory, Product, ProductDetail } from "@/types";

import {
  fetchBrands,
  fetchCategories,
  fetchProductLive,
  fetchProductsInCategory,
  fetchSuperCategories,
  type RawProduct,
  SUPER_CATEGORY_IDS,
} from "./client";

const TTL_MS = 5 * 60 * 1000;
const NEW_FOR_DAYS = 60;
const LIMITED_STOCK_AT = 10;

type Snapshot = {
  superCategories: CatalogSuperCategory[];
  products: ProductDetail[];
  byId: Map<string, ProductDetail>;
  brands: Map<string, CatalogBrand>;
  builtAt: number;
};

// ───────────────────────── Normalising ─────────────────────────

const money = (n: number | null | undefined) => Math.round((n ?? 0) * 100) / 100;

/** "Brand: Noise, Model Name: Airwave Max 3, Color: Carbon Black" → [["Brand","Noise"], …] */
export function parseSpecs(text: string | null): [string, string][] {
  if (!text) return [];
  // Split on commas that start a new "Key:" (values themselves may contain commas).
  return text
    .split(/,\s*(?=[A-Za-z][A-Za-z0-9 ()/&.-]{0,40}:)/)
    .map((part) => {
      const i = part.indexOf(":");
      return i > 0 ? ([part.slice(0, i).trim(), part.slice(i + 1).trim()] as [string, string]) : null;
    })
    .filter((x): x is [string, string] => !!x && !!x[0] && !!x[1]);
}

function keyFeatures(raw: RawProduct["keyFeatures"]): string[] {
  if (Array.isArray(raw)) return raw.filter(Boolean).map(String);
  if (typeof raw === "string" && raw.trim()) return raw.split(/\r?\n|;|•/).map((s) => s.trim()).filter(Boolean);
  return [];
}

export function normalise(
  p: RawProduct,
  ctx: { category: { id: string; name: string }; superCategory: { id: string; name: string }; brand: CatalogBrand | null },
): ProductDetail {
  const price = money(p.price);
  const mrp = Math.max(price, money(p.displayMrp ?? p.price));
  const images = [p.image, ...(p.images ?? [])].filter((u, i, all): u is string => !!u && all.indexOf(u) === i);
  const stock = Math.max(0, p.stock ?? 0);
  const ageDays = (Date.now() - new Date(p.createdAt).getTime()) / 86_400_000;
  return {
    id: String(p.id),
    sku: p.sku,
    name: p.name.trim(),
    image: images[0] ?? null,
    images,
    price,
    mrp,
    taxRate: p.taxRate ?? 0,
    stock,
    brand: ctx.brand,
    category: ctx.category,
    superCategory: ctx.superCategory,
    createdAt: p.createdAt,
    badge: stock > 0 && stock <= LIMITED_STOCK_AT ? "LIMITED STOCK" : ageDays <= NEW_FOR_DAYS ? "NEW" : undefined,
    description: p.description?.trim() || null,
    specs: parseSpecs(p.specification),
    keyFeatures: keyFeatures(p.keyFeatures),
    hsnCode: p.hsnCode == null ? null : String(p.hsnCode),
  };
}

/** Lists don't need the long-form fields; keeps payloads sent to the browser small. */
export const toSummary = (p: ProductDetail): Product => ({
  id: p.id,
  sku: p.sku,
  name: p.name,
  image: p.image,
  images: p.images,
  price: p.price,
  offer: p.offer,
  mrp: p.mrp,
  taxRate: p.taxRate,
  stock: p.stock,
  brand: p.brand,
  category: p.category,
  superCategory: p.superCategory,
  createdAt: p.createdAt,
  badge: p.badge,
});

// ───────────────────────── Building the snapshot ─────────────────────────

async function build(): Promise<Snapshot> {
  const started = Date.now();
  const [supers, brandList] = await Promise.all([fetchSuperCategories(), fetchBrands()]);
  const brands = new Map(brandList.map((b) => [String(b.id), { id: String(b.id), name: b.name.trim(), logo: b.logo }]));

  const superCategories: CatalogSuperCategory[] = [];
  const products: ProductDetail[] = [];
  const byId = new Map<string, ProductDetail>();

  for (const superId of SUPER_CATEGORY_IDS) {
    const sup = supers.find((s) => s.id === superId);
    if (!sup) continue;
    const superRef = { id: String(sup.id), name: sup.name };
    const cats = await fetchCategories(superId);
    // Categories load in parallel; each one pages through its products.
    const perCategory = await Promise.all(cats.map((c) => fetchProductsInCategory(c.id)));

    const categories: CatalogCategory[] = cats.map((c, i) => {
      const catRef = { id: String(c.id), name: c.name };
      let count = 0;
      for (const raw of perCategory[i]) {
        if (raw.deletedAt || raw.isVariant || raw.price == null || byId.has(String(raw.id))) continue;
        const product = normalise(raw, {
          category: catRef,
          superCategory: superRef,
          brand: raw.brandId != null ? (brands.get(String(raw.brandId)) ?? null) : null,
        });
        products.push(product);
        byId.set(product.id, product);
        count++;
      }
      return { id: catRef.id, name: c.name, image: c.image, superCategoryId: superRef.id, productCount: count };
    });
    superCategories.push({ id: superRef.id, name: sup.name, image: sup.image, categories });
  }

  console.log(`[catalog] snapshot built: ${products.length} products in ${Date.now() - started}ms`);
  return { superCategories, products, byId, brands, builtAt: Date.now() };
}

// Kept on globalThis so dev hot-reloads don't throw the snapshot away.
const store = globalThis as unknown as { __catalog?: { snapshot: Snapshot | null; building: Promise<Snapshot> | null } };
const state = (store.__catalog ??= { snapshot: null, building: null });

function rebuild() {
  state.building ??= build()
    .then((s) => (state.snapshot = s))
    .finally(() => (state.building = null));
  return state.building;
}

/** The current snapshot. Stale ones are served immediately while a fresh one loads. */
export async function getCatalog(): Promise<Snapshot> {
  const snap = state.snapshot;
  if (!snap) return rebuild();
  if (Date.now() - snap.builtAt > TTL_MS) void rebuild().catch((e) => console.error("[catalog] refresh failed", e));
  return snap;
}

// ───────────────────────── Prices for one person ─────────────────────────

/**
 * The snapshot is shared by everyone, so it holds member prices. This returns a COPY with one
 * person's best offer applied; the shared product is never changed.
 */
export function withOffer<P extends Product>(p: P, book: OfferBook | null): P {
  if (!book?.byProduct.has(p.id)) return p;
  const best = bestOffer(new Prisma.Decimal(p.price.toFixed(2)), p.id, book);
  if (!best) return p;
  const { offer, unitPrice, left } = best;
  return {
    ...p,
    price: unitPrice.toNumber(),
    offer: { name: offer.catalogName, payer: offer.payer, listPrice: p.price, left: Number.isFinite(left) ? left : null },
  };
}

// ───────────────────────── Queries ─────────────────────────

export type ProductQuery = {
  superCategory?: string;
  category?: string;
  brands?: string[];
  q?: string;
  minPrice?: number;
  maxPrice?: number;
  minDiscount?: number;
  sort?: "featured" | "price-asc" | "price-desc" | "discount" | "new";
  page?: number;
  size?: number;
};

export const discountOf = (p: Pick<Product, "price" | "mrp">) => (p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0);

/** Every word of the query must appear in the name, brand, category or SKU. */
function matches(p: Product, q: string) {
  const hay = `${p.name} ${p.brand?.name ?? ""} ${p.category.name} ${p.superCategory.name} ${p.sku ?? ""}`.toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => hay.includes(word));
}

/** `book` = the viewer's offers, so filters and sorting use the prices they actually see. */
export async function queryProducts(query: ProductQuery, book: OfferBook | null = null) {
  const { products } = await getCatalog();
  const q = query.q?.trim() ?? "";

  // Scope (super category / category / search) first: facets are counted within the scope.
  const scoped = products
    .filter(
      (p) =>
        (!query.superCategory || p.superCategory.id === query.superCategory) &&
        (!query.category || p.category.id === query.category) &&
        (!q || matches(p, q)),
    )
    .map((p) => withOffer(p, book));

  const brandCounts = new Map<string, { brand: CatalogBrand; count: number }>();
  for (const p of scoped) {
    if (!p.brand) continue;
    const entry = brandCounts.get(p.brand.id) ?? { brand: p.brand, count: 0 };
    entry.count++;
    brandCounts.set(p.brand.id, entry);
  }

  const filtered = scoped.filter(
    (p) =>
      (!query.brands?.length || (p.brand && query.brands.includes(p.brand.id))) &&
      (query.minPrice === undefined || p.price >= query.minPrice) &&
      (query.maxPrice === undefined || p.price <= query.maxPrice) &&
      (!query.minDiscount || discountOf(p) >= query.minDiscount),
  );

  const sorted = [...filtered];
  switch (query.sort) {
    case "price-asc":
      sorted.sort((a, b) => a.price - b.price);
      break;
    case "price-desc":
      sorted.sort((a, b) => b.price - a.price);
      break;
    case "discount":
      sorted.sort((a, b) => discountOf(b) - discountOf(a));
      break;
    case "new":
      sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      break;
    default:
      // "Featured": in-stock first, then the catalogue's own order.
      sorted.sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0));
  }

  const size = Math.min(Math.max(query.size ?? 24, 1), 100);
  const page = Math.max(query.page ?? 0, 0);
  return {
    products: sorted.slice(page * size, page * size + size).map(toSummary),
    total: sorted.length,
    page,
    size,
    brands: [...brandCounts.values()].sort((a, b) => a.brand.name.localeCompare(b.brand.name)),
  };
}

export async function getProduct(id: string, book: OfferBook | null = null) {
  const product = (await getCatalog()).byId.get(id);
  return product ? withOffer(product, book) : null;
}

export async function getSuperCategories() {
  return (await getCatalog()).superCategories;
}

export async function findCategory(id: string) {
  for (const sup of await getSuperCategories()) {
    const cat = sup.categories.find((c) => c.id === id);
    if (cat) return { category: cat, superCategory: sup };
  }
  return null;
}

/** Brands that have at least one product here, with counts and starting price. */
export async function getBrandsWithProducts(book: OfferBook | null = null) {
  const { products } = await getCatalog();
  const map = new Map<string, { brand: CatalogBrand; count: number; from: number; sample: (string | null)[] }>();
  for (const p of products) {
    if (!p.brand) continue;
    const e = map.get(p.brand.id) ?? { brand: p.brand, count: 0, from: Infinity, sample: [] };
    e.count++;
    e.from = Math.min(e.from, withOffer(p, book).price);
    if (e.sample.length < 3) e.sample.push(p.image);
    map.set(p.brand.id, e);
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
}

export async function getBrand(id: string) {
  return (await getCatalog()).brands.get(id) ?? null;
}

// ───────────────────────── Live lookups (checkout) ─────────────────────────

/**
 * Read a product straight from the products API, bypassing the snapshot, so an order is
 * priced with the current price and stock. Null if it doesn't exist or isn't sold here.
 */
export async function getLiveProduct(id: string): Promise<ProductDetail | null> {
  const detail = await fetchProductLive(id);
  if (!detail || !detail.superCategory || !SUPER_CATEGORY_IDS.includes(detail.superCategory.id)) return null;
  const { product, category, superCategory } = detail;
  if (product.price == null || product.isVariant) return null;
  const brand = product.brandId != null ? await getBrand(String(product.brandId)).catch(() => null) : null;
  return normalise(product, {
    category: category ? { id: String(category.id), name: category.name } : { id: "", name: "" },
    superCategory: { id: String(superCategory.id), name: superCategory.name },
    brand,
  });
}
