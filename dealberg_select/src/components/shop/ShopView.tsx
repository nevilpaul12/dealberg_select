"use client";

import { ChevronRight, Search, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { ProductCard } from "@/components/product/ProductCard";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { getBrand } from "@/data/brands";
import { CATEGORY_LABEL, matchesQuery, products } from "@/data/products";
import { discountPercent, formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CategorySlug, Product } from "@/types";

export type ShopFilters = {
  category: CategorySlug | "all";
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

const CATEGORIES: (CategorySlug | "all")[] = ["all", "electronics", "appliances", "clothing", "merchandise"];

const PRICE_RANGES = [
  { id: "under-500", label: "Under ₹500", max: 499 },
  { id: "500-2000", label: "₹500 – ₹2,000", min: 500, max: 2000 },
  { id: "2000-10000", label: "₹2,000 – ₹10,000", min: 2000, max: 10000 },
  { id: "10000-50000", label: "₹10,000 – ₹50,000", min: 10000, max: 50000 },
  { id: "over-50000", label: "Over ₹50,000", min: 50000 },
];

const DISCOUNTS = [10, 25, 40];

const SORTS = [
  { id: "featured", label: "Featured" },
  { id: "price-asc", label: "Price: low to high" },
  { id: "price-desc", label: "Price: high to low" },
  { id: "discount", label: "Biggest discount" },
  { id: "new", label: "New arrivals first" },
];

const categoryLabel = (c: CategorySlug | "all") => (c === "all" ? "All products" : CATEGORY_LABEL[c]);

function inPrice(p: Product, f: ShopFilters) {
  if (f.max !== null && p.price > f.max) return false;
  const range = PRICE_RANGES.find((r) => r.id === f.price);
  if (!range) return true;
  return (range.min === undefined || p.price >= range.min) && (range.max === undefined || p.price <= range.max);
}

function toQuery(f: ShopFilters) {
  const params = new URLSearchParams();
  if (f.category !== "all") params.set("category", f.category);
  if (f.brands.length) params.set("brand", f.brands.join(","));
  if (f.price) params.set("price", f.price);
  if (f.max !== null) params.set("max", String(f.max));
  if (f.discount) params.set("discount", String(f.discount));
  if (f.sort !== "featured") params.set("sort", f.sort);
  if (f.q) params.set("q", f.q);
  const qs = params.toString();
  return qs ? `/shop?${qs}` : "/shop";
}

export function ShopView({ initial }: { initial: ShopFilters }) {
  const [f, setF] = useState<ShopFilters>(initial);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const update = (patch: Partial<ShopFilters>) => setF((cur) => ({ ...cur, ...patch }));

  // Keep the URL shareable without a server round trip on every click.
  useEffect(() => {
    window.history.replaceState(null, "", toQuery(f));
  }, [f]);

  const searched = useMemo(() => products.filter((p) => matchesQuery(p, f.q)), [f.q]);
  const inCategory = useMemo(
    () => (f.category === "all" ? searched : searched.filter((p) => p.category === f.category)),
    [searched, f.category]
  );

  const brandOptions = useMemo(() => {
    const counts = new Map<string, number>();
    inCategory.forEach((p) => counts.set(p.brand, (counts.get(p.brand) ?? 0) + 1));
    return [...counts.entries()]
      .map(([slug, count]) => ({ slug, count, name: getBrand(slug)?.name ?? slug }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [inCategory]);

  const results = useMemo(() => {
    const list = inCategory.filter(
      (p) =>
        (f.brands.length === 0 || f.brands.includes(p.brand)) &&
        inPrice(p, f) &&
        discountPercent(p.price, p.mrp) >= f.discount
    );
    const sorted = [...list];
    if (f.sort === "price-asc") sorted.sort((a, b) => a.price - b.price);
    if (f.sort === "price-desc") sorted.sort((a, b) => b.price - a.price);
    if (f.sort === "discount") sorted.sort((a, b) => discountPercent(b.price, b.mrp) - discountPercent(a.price, a.mrp));
    if (f.sort === "new") sorted.sort((a, b) => Number(b.badge === "NEW") - Number(a.badge === "NEW"));
    return sorted;
  }, [inCategory, f]);

  const chips: { label: string; clear: () => void }[] = [
    ...(f.q ? [{ label: `“${f.q}”`, clear: () => update({ q: "" }) }] : []),
    ...f.brands.map((b) => ({ label: getBrand(b)?.name ?? b, clear: () => update({ brands: f.brands.filter((x) => x !== b) }) })),
    ...(f.price ? [{ label: PRICE_RANGES.find((r) => r.id === f.price)?.label ?? "", clear: () => update({ price: null }) }] : []),
    ...(f.max !== null ? [{ label: `Up to ${formatINR(f.max)}`, clear: () => update({ max: null }) }] : []),
    ...(f.discount ? [{ label: `${f.discount}%+ off`, clear: () => update({ discount: 0 }) }] : []),
  ];
  const clearAll = () => update({ brands: [], price: null, max: null, discount: 0, q: "" });

  const renderPanel = (inDrawer = false) => (
    <FilterPanel
      inDrawer={inDrawer}
      f={f}
      brandOptions={brandOptions}
      onToggleBrand={(slug) =>
        update({ brands: f.brands.includes(slug) ? f.brands.filter((b) => b !== slug) : [...f.brands, slug] })
      }
      onPrice={(price) => update({ price, max: null })}
      onDiscount={(discount) => update({ discount })}
      onClear={clearAll}
      hasFilters={chips.length > 0}
    />
  );

  const title = f.q && f.category === "all" ? `Results for “${f.q}”` : categoryLabel(f.category);

  return (
    <div className="px-5 py-8 md:px-10 md:py-12 xl:px-16">
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-1.5 text-sm text-ink/55">
          <li>
            <Link href="/" className="hover:text-ink">
              Home
            </Link>
          </li>
          <ChevronRight className="size-3.5 text-ink/30" aria-hidden />
          <li>
            <button type="button" onClick={() => update({ category: "all" })} className="hover:text-ink">
              Shop
            </button>
          </li>
          {f.category !== "all" && (
            <>
              <ChevronRight className="size-3.5 text-ink/30" aria-hidden />
              <li aria-current="page" className="font-medium text-ink">
                {CATEGORY_LABEL[f.category]}
              </li>
            </>
          )}
        </ol>
      </nav>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-semibold tracking-[-0.03em] text-ink md:text-4xl">{title}</h1>
          <p className="mt-1 text-sm text-ink/55" aria-live="polite">
            {results.length} {results.length === 1 ? "product" : "products"}
          </p>
        </div>
        <label className="relative w-full sm:w-72">
          <span className="sr-only">Search within results</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink/40" aria-hidden />
          <input
            type="search"
            value={f.q}
            onChange={(e) => update({ q: e.target.value })}
            placeholder="Search products, brands…"
            className="h-10 w-full rounded-full border border-line bg-surface pl-10 pr-4 text-sm text-ink outline-none transition placeholder:text-ink/40 focus:border-ink/30 focus:bg-white focus:ring-4 focus:ring-ink/5"
          />
        </label>
      </div>

      {/* Category tabs */}
      <div className="no-scrollbar -mx-5 mt-6 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0" role="tablist" aria-label="Category">
        {CATEGORIES.map((c) => {
          const count = c === "all" ? searched.length : searched.filter((p) => p.category === c).length;
          const active = f.category === c;
          return (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => update({ category: c, brands: [] })}
              className={cn(
                "inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition",
                active ? "border-ink bg-ink text-white" : "border-line text-ink/70 hover:border-ink/25 hover:text-ink"
              )}
            >
              {categoryLabel(c).replace("All products", "All")}
              <span className={cn("text-xs", active ? "text-white/60" : "text-ink/40")}>{count}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10">
        <aside className="hidden lg:block">
          <div className="sticky top-24">{renderPanel()}</div>
        </aside>

        <div className="min-w-0">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-2 border-b border-line pb-4">
            <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
              <SheetTrigger asChild>
                <button
                  type="button"
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-ink transition hover:border-ink/25 lg:hidden"
                >
                  <SlidersHorizontal className="size-4" /> Filters
                  {chips.length > 0 && (
                    <span className="grid min-w-5 place-items-center rounded-full bg-ink px-1.5 text-[11px] leading-5 text-white">
                      {chips.length}
                    </span>
                  )}
                </button>
              </SheetTrigger>
              <SheetContent side="left" className="flex w-[86%] max-w-sm flex-col bg-white p-0">
                <SheetTitle className="border-b border-line px-5 py-4 font-heading text-lg font-semibold text-ink">Filters</SheetTitle>
                <div className="flex-1 overflow-y-auto px-5 py-5">{renderPanel(true)}</div>
                <div className="border-t border-line p-4">
                  <button
                    type="button"
                    onClick={() => setFiltersOpen(false)}
                    className="h-11 w-full rounded-full bg-ink text-sm font-medium text-white transition hover:bg-brand-deep"
                  >
                    Show {results.length} {results.length === 1 ? "product" : "products"}
                  </button>
                </div>
              </SheetContent>
            </Sheet>

            {chips.map((c) => (
              <button
                key={c.label}
                type="button"
                onClick={c.clear}
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-surface px-3 text-xs font-medium text-ink/80 ring-1 ring-line transition hover:bg-surface-2"
                aria-label={`Remove filter ${c.label}`}
              >
                {c.label} <X className="size-3.5 text-ink/45" />
              </button>
            ))}
            {chips.length > 1 && (
              <button type="button" onClick={clearAll} className="text-xs font-medium text-ink/55 underline-offset-2 hover:text-ink hover:underline">
                Clear all
              </button>
            )}

            <label className="ml-auto flex items-center gap-2 text-sm text-ink/55">
              Sort by
              <select
                value={f.sort}
                onChange={(e) => update({ sort: e.target.value })}
                className="h-10 rounded-full border border-line bg-white px-3 text-sm font-medium text-ink outline-none focus:border-ink/30 focus:ring-4 focus:ring-ink/5"
              >
                {SORTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {results.length === 0 ? (
            <div className="mt-10 rounded-3xl border border-dashed border-line px-6 py-16 text-center">
              <p className="font-semibold text-ink">No products match these filters</p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-ink/55">Try removing a filter or searching for something else.</p>
              <button
                type="button"
                onClick={() => update({ category: "all", brands: [], price: null, max: null, discount: 0, q: "" })}
                className="mt-5 inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-medium text-white transition hover:bg-brand-deep"
              >
                Show all products
              </button>
            </div>
          ) : (
            <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 xl:grid-cols-4 3xl:grid-cols-5">
              {results.map((p) => (
                <li key={p.id}>
                  <ProductCard product={p} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function FilterPanel({
  inDrawer,
  f,
  brandOptions,
  onToggleBrand,
  onPrice,
  onDiscount,
  onClear,
  hasFilters,
}: {
  inDrawer?: boolean;
  f: ShopFilters;
  brandOptions: { slug: string; name: string; count: number }[];
  onToggleBrand: (slug: string) => void;
  onPrice: (id: string | null) => void;
  onDiscount: (d: number) => void;
  onClear: () => void;
  hasFilters: boolean;
}) {
  return (
    <div className="space-y-7">
      <div className={cn("flex items-center justify-between", inDrawer && !hasFilters && "hidden")}>
        <p className={cn("text-sm font-semibold text-ink", inDrawer && "sr-only")}>Filters</p>
        {hasFilters && (
          <button type="button" onClick={onClear} className="text-xs font-medium text-ink/55 hover:text-ink hover:underline">
            Clear all
          </button>
        )}
      </div>

      <fieldset>
        <legend className="mb-3 text-xs font-medium uppercase tracking-[0.14em] text-ink/45">Brand</legend>
        <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
          {brandOptions.map((b) => (
            <label key={b.slug} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-sm text-ink/80 hover:bg-surface">
              <input
                type="checkbox"
                checked={f.brands.includes(b.slug)}
                onChange={() => onToggleBrand(b.slug)}
                className="size-4 rounded accent-ink"
              />
              <span className="flex-1 truncate">{b.name}</span>
              <span className="text-xs text-ink/40">{b.count}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-3 text-xs font-medium uppercase tracking-[0.14em] text-ink/45">Price</legend>
        <div className="space-y-1">
          {[{ id: null as string | null, label: "Any price" }, ...PRICE_RANGES].map((r) => (
            <label key={r.id ?? "any"} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-sm text-ink/80 hover:bg-surface">
              <input
                type="radio"
                name="price"
                checked={f.price === r.id && (r.id !== null || f.max === null)}
                onChange={() => onPrice(r.id)}
                className="size-4 accent-ink"
              />
              {r.label}
            </label>
          ))}
          {f.max !== null && (
            <p className="px-1.5 pt-1 text-xs text-ink/50">Showing items up to {formatINR(f.max)}</p>
          )}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-3 text-xs font-medium uppercase tracking-[0.14em] text-ink/45">Discount</legend>
        <div className="space-y-1">
          {[0, ...DISCOUNTS].map((d) => (
            <label key={d} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-sm text-ink/80 hover:bg-surface">
              <input type="radio" name="discount" checked={f.discount === d} onChange={() => onDiscount(d)} className="size-4 accent-ink" />
              {d === 0 ? "Any discount" : `${d}% off or more`}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
