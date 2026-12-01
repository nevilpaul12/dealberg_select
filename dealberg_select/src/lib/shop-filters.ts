// Shop filter state and how it maps to URLs. Plain module (no "use client") so both the
// /shop Server Component and the <ShopView> Client Component can import it.

export type ShopFilters = {
  /** Super category id, or "all". */
  super: string;
  /** Category id within the super category. */
  category: string | null;
  /** Brand ids. */
  brands: string[];
  /** Id of a preset price range. */
  price: string | null;
  /** "Under ₹X" cap, e.g. from the budget tiles. */
  max: number | null;
  /** Minimum % off MRP. */
  discount: number;
  sort: string;
  q: string;
};

export const PAGE_SIZE = 24;

export const PRICE_RANGES = [
  { id: "under-500", label: "Under ₹500", max: 499 },
  { id: "500-2000", label: "₹500 – ₹2,000", min: 500, max: 2000 },
  { id: "2000-10000", label: "₹2,000 – ₹10,000", min: 2000, max: 10000 },
  { id: "10000-50000", label: "₹10,000 – ₹50,000", min: 10000, max: 50000 },
  { id: "over-50000", label: "Over ₹50,000", min: 50000 },
];

/** Filters → query string for /api/catalog/products (and the shareable /shop URL). */
export function apiQuery(f: ShopFilters, page = 0) {
  const range = PRICE_RANGES.find((r) => r.id === f.price);
  const max = f.max ?? range?.max;
  const params = new URLSearchParams();
  if (f.super !== "all") params.set("super", f.super);
  if (f.category) params.set("category", f.category);
  if (f.brands.length) params.set("brand", f.brands.join(","));
  if (range?.min !== undefined) params.set("min", String(range.min));
  if (max !== undefined) params.set("max", String(max));
  if (f.discount) params.set("discount", String(f.discount));
  if (f.sort !== "featured") params.set("sort", f.sort);
  if (f.q.trim()) params.set("q", f.q.trim());
  params.set("page", String(page));
  params.set("size", String(PAGE_SIZE));
  return params.toString();
}

export function shopUrl(f: ShopFilters) {
  const params = new URLSearchParams();
  if (f.super !== "all") params.set("super", f.super);
  if (f.category) params.set("category", f.category);
  if (f.brands.length) params.set("brand", f.brands.join(","));
  if (f.price) params.set("price", f.price);
  if (f.max !== null) params.set("max", String(f.max));
  if (f.discount) params.set("discount", String(f.discount));
  if (f.sort !== "featured") params.set("sort", f.sort);
  if (f.q) params.set("q", f.q);
  const qs = params.toString();
  return qs ? `/shop?${qs}` : "/shop";
}

