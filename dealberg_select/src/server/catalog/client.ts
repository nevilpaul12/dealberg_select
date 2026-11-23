// Low-level client for the DealBerg products API (PRODUCTS_URL).
//
// Every response from that API looks like:
//   { status: true|false, msg: "...", statusCode: 200, result: <payload> }
// Note: it can answer HTTP 200 with status:false on errors, so we check `status`, not just res.ok.
import "server-only";

import { unstable_rethrow } from "next/navigation";

import { AppError } from "@/server/http";

/** Which super categories this storefront sells. 6 = Electronics, 7 = Merchandise. */
export const SUPER_CATEGORY_IDS = [6, 7];

// ───────────────────────── Raw shapes (as the API sends them) ─────────────────────────

export type RawCategory = { id: number; name: string; image: string | null };
export type RawBrand = { id: number; name: string; logo: string | null };

export type RawProduct = {
  id: number;
  sku: string | null;
  name: string;
  description: string | null;
  specification: string | null;
  image: string | null;
  images: string[] | null;
  brandId: number | null;
  /** Selling price INCLUDING GST (= basePrice + taxAmount). */
  price: number | null;
  basePrice: number | null;
  taxAmount: number | null;
  taxRate: number | null;
  subCategoryId: number | null;
  stock: number | null;
  hsnCode: number | string | null;
  keyFeatures: string | string[] | null;
  displayMrp: number | null;
  isVariant: boolean;
  createdAt: string;
  deletedAt: string | null;
};

export type RawProductDetail = {
  product: RawProduct;
  category: { id: number; name: string; superCategoryId: number } | null;
  subCategory: { id: number; name: string; categoryId: number } | null;
  superCategory: { id: number; name: string } | null;
};

// ───────────────────────── Requests ─────────────────────────

function baseUrl() {
  const url = process.env.PRODUCTS_URL;
  if (!url) throw new Error("PRODUCTS_URL is not set (see .env.example)");
  return url.replace(/\/+$/, "");
}

async function call<T>(path: string, init?: { method?: "GET" | "POST"; body?: unknown; timeoutMs?: number }): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${baseUrl()}${path}`, {
      method: init?.method ?? "GET",
      headers: init?.body ? { "Content-Type": "application/json" } : undefined,
      body: init?.body ? JSON.stringify(init.body) : undefined,
      // We cache in our own catalogue layer (src/server/catalog/index.ts), so skip Next's fetch cache.
      cache: "no-store",
      signal: AbortSignal.timeout(init?.timeoutMs ?? 20_000),
    });
  } catch (err) {
    // During `next build`, Next throws an internal error here to say "this page is dynamic,
    // don't prerender it". That's not an outage — let it through.
    unstable_rethrow(err);
    console.error("[catalog] request failed", path, err);
    throw new AppError(503, "CATALOG_UNAVAILABLE", "The product catalogue is unavailable right now. Please try again shortly.");
  }
  const json = (await res.json().catch(() => null)) as { status?: boolean; msg?: string; statusCode?: number; result?: T } | null;
  // "Not found" arrives as HTTP 200 with { status: false, statusCode: 404 }.
  if (json?.status === false && json.statusCode === 404) throw new AppError(404, "NOT_FOUND", json.msg ?? "Not found");
  if (!res.ok || !json?.status) {
    console.error("[catalog] bad response", path, res.status, json?.msg);
    throw new AppError(503, "CATALOG_UNAVAILABLE", "The product catalogue is unavailable right now. Please try again shortly.");
  }
  return json.result as T;
}

export const fetchSuperCategories = () =>
  call<{ categoryList: RawCategory[] }>("/categories/super-getall").then((r) => r.categoryList);

export const fetchCategories = (superCategoryId: number) =>
  call<{ categoryList: RawCategory[] }>(`/categories/get-all/${superCategoryId}`).then((r) => r.categoryList);

export const fetchBrands = () => call<{ BrandList: RawBrand[] }>("/brand/get-all").then((r) => r.BrandList);

/**
 * Every product in the given categories, following pagination.
 * The API's GET variant of this route is broken, so this uses POST with the filter in the body.
 */
export async function fetchProductsInCategory(categoryId: number) {
  const size = 500;
  const all: RawProduct[] = [];
  for (let page = 0; page < 50; page++) {
    const batch = await call<RawProduct[]>(`/products/generic-get-all?page=${page}&size=${size}`, {
      method: "POST",
      body: { category: [categoryId] },
      timeoutMs: 45_000,
    });
    all.push(...batch);
    if (batch.length < size) break;
  }
  return all;
}

/** One product, always fresh (used to price an order at checkout). Null if it doesn't exist. */
export async function fetchProductLive(id: string | number): Promise<RawProductDetail | null> {
  try {
    const detail = await call<RawProductDetail>(`/products/gfind/${id}`);
    return detail?.product && !detail.product.deletedAt ? detail : null;
  } catch (err) {
    if (err instanceof AppError && err.status === 404) return null; // unknown id; outages still throw
    throw err;
  }
}
