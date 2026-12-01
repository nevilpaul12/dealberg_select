"use client";

// The shop: search, filter, sort and page the catalogue.
//
// The page (src/app/shop/page.tsx) renders the first page of results on the server, so the
// shop appears instantly. After that, every filter change asks /api/catalog/products for the
// matching page — the browser never downloads the whole catalogue.

import { ChevronRight, Loader2, Search, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { ProductCard } from "@/components/product/ProductCard";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { api, type ApiProductPage, errorMessage } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";
import { apiQuery, PRICE_RANGES, type ShopFilters, shopUrl } from "@/lib/shop-filters";
import type { CatalogSuperCategory, Product } from "@/types";

const DISCOUNTS = [10, 25, 40];

const SORTS = [
  { id: "featured", label: "Featured" },
  { id: "price-asc", label: "Price: low to high" },
  { id: "price-desc", label: "Price: high to low" },
  { id: "discount", label: "Biggest discount" },
  { id: "new", label: "New arrivals first" },
];

export function ShopView({
  initial,
  initialData,
  superCategories,
}: {
  initial: ShopFilters;
  initialData: ApiProductPage;
  superCategories: CatalogSuperCategory[];
}) {
  const [f, setF] = useState<ShopFilters>(initial);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [result, setResult] = useState({ qs: apiQuery(initial), data: initialData, items: initialData.products });
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const update = (patch: Partial<ShopFilters>) => setF((cur) => ({ ...cur, ...patch }));

  const qs = apiQuery(f);
  const loading = result.qs !== qs; // showing results for older filters while new ones load
  const latest = useRef(qs);

  // Keep the URL shareable, and fetch page 0 whenever the filters change (search is debounced).
  useEffect(() => {
    window.history.replaceState(null, "", shopUrl(f));
    latest.current = qs;
    if (result.qs === qs) return;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      api<ApiProductPage>(`/api/catalog/products?${qs}`, { signal: ctrl.signal })
        .then((data) => {
          if (latest.current === qs) setResult({ qs, data, items: data.products });
          setError(null);
        })
        .catch((err) => {
          if ((err as Error).name !== "AbortError") setError(errorMessage(err));
        });
    }, 250);
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `qs` captures every filter
  }, [qs]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const next = await api<ApiProductPage>(`/api/catalog/products?${apiQuery(f, result.data.page + 1)}`);
      setResult((cur) => ({ ...cur, data: next, items: [...cur.items, ...next.products] }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoadingMore(false);
    }
  };

  const activeSuper = superCategories.find((s) => s.id === f.super);
  const activeCategory = activeSuper?.categories.find((c) => c.id === f.category) ?? superCategories.flatMap((s) => s.categories).find((c) => c.id === f.category);
  const brandOptions = result.data.brands.map(({ brand, count }) => ({ id: brand.id, name: brand.name, count }));
  const brandName = (id: string) => brandOptions.find((b) => b.id === id)?.name ?? "Brand";
  const total = result.data.total;
  const items: Product[] = result.items;

  const chips: { label: string; clear: () => void }[] = [
    ...(f.q ? [{ label: `“${f.q}”`, clear: () => update({ q: "" }) }] : []),
    ...f.brands.map((b) => ({ label: brandName(b), clear: () => update({ brands: f.brands.filter((x) => x !== b) }) })),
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
      onToggleBrand={(id) => update({ brands: f.brands.includes(id) ? f.brands.filter((b) => b !== id) : [...f.brands, id] })}
      onPrice={(price) => update({ price, max: null })}
      onDiscount={(discount) => update({ discount })}
      onClear={clearAll}
      hasFilters={chips.length > 0}
    />
  );

  const title = activeCategory?.name ?? activeSuper?.name ?? (f.q ? `Results for “${f.q}”` : "All products");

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
            <button type="button" onClick={() => update({ super: "all", category: null, brands: [] })} className="hover:text-ink">
              Shop
            </button>
          </li>
          {activeSuper && (
            <>
              <ChevronRight className="size-3.5 text-ink/30" aria-hidden />
              <li>
                <button type="button" onClick={() => update({ category: null, brands: [] })} className={cn("hover:text-ink", !activeCategory && "font-medium text-ink")}>
                  {activeSuper.name}
                </button>
              </li>
            </>
          )}
          {activeCategory && (
            <>
              <ChevronRight className="size-3.5 text-ink/30" aria-hidden />
              <li aria-current="page" className="font-medium text-ink">
                {activeCategory.name}
              </li>
            </>
          )}
        </ol>
      </nav>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-semibold tracking-[-0.03em] text-ink md:text-4xl">{title}</h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-ink/55" aria-live="polite">
            {total} {total === 1 ? "product" : "products"}
            {loading && <Loader2 className="size-3.5 animate-spin" aria-label="Updating results" />}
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

      {/* Super category tabs */}
      <div className="no-scrollbar -mx-5 mt-6 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0" role="tablist" aria-label="Department">
        {[{ id: "all", name: "All", count: superCategories.reduce((n, s) => n + s.categories.reduce((m, c) => m + c.productCount, 0), 0) }, ...superCategories.map((s) => ({ id: s.id, name: s.name, count: s.categories.reduce((m, c) => m + c.productCount, 0) }))].map((t) => {
          const active = f.super === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => update({ super: t.id, category: null, brands: [] })}
              className={cn(
                "inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition",
                active ? "border-ink bg-ink text-white" : "border-line text-ink/70 hover:border-ink/25 hover:text-ink"
              )}
            >
              {t.name}
              <span className={cn("text-xs", active ? "text-white/60" : "text-ink/40")}>{t.count}</span>
            </button>
          );
        })}
      </div>

      {/* Categories of the selected department */}
      {activeSuper && (
        <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0" aria-label={`${activeSuper.name} categories`}>
          {activeSuper.categories.map((c) => {
            const active = f.category === c.id;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={active}
                onClick={() => update({ category: active ? null : c.id, brands: [] })}
                className={cn(
                  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition",
                  active ? "bg-brand text-white" : "bg-surface text-ink/70 ring-1 ring-line hover:text-ink"
                )}
              >
                {c.name} <span className={active ? "text-white/70" : "text-ink/40"}>{c.productCount}</span>
              </button>
            );
          })}
        </div>
      )}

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
                    <span className="grid min-w-5 place-items-center rounded-full bg-ink px-1.5 text-[11px] leading-5 text-white">{chips.length}</span>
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
                    Show {total} {total === 1 ? "product" : "products"}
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

          {error && (
            <p role="alert" className="mt-6 rounded-2xl bg-sale-soft px-5 py-4 text-sm text-sale">
              {error}
            </p>
          )}

          {items.length === 0 && !loading ? (
            <div className="mt-10 rounded-3xl border border-dashed border-line px-6 py-16 text-center">
              <p className="font-semibold text-ink">No products match these filters</p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-ink/55">Try removing a filter or searching for something else.</p>
              <button
                type="button"
                onClick={() => update({ super: "all", category: null, brands: [], price: null, max: null, discount: 0, q: "" })}
                className="mt-5 inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-medium text-white transition hover:bg-brand-deep"
              >
                Show all products
              </button>
            </div>
          ) : (
            <>
              <ul className={cn("mt-6 grid grid-cols-2 gap-x-4 gap-y-10 transition-opacity sm:grid-cols-3 xl:grid-cols-4 3xl:grid-cols-5", loading && "opacity-50")}>
                {items.map((p) => (
                  <li key={p.id}>
                    <ProductCard product={p} />
                  </li>
                ))}
              </ul>
              {items.length < total && !loading && (
                <div className="mt-10 flex flex-col items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void loadMore()}
                    disabled={loadingMore}
                    className="inline-flex h-11 items-center gap-2 rounded-full border border-line px-6 text-sm font-medium text-ink transition hover:border-ink hover:bg-ink hover:text-white disabled:opacity-60"
                  >
                    {loadingMore && <Loader2 className="size-4 animate-spin" />} Load more
                  </button>
                  <p className="text-xs text-ink/45">
                    Showing {items.length} of {total}
                  </p>
                </div>
              )}
            </>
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
  brandOptions: { id: string; name: string; count: number }[];
  onToggleBrand: (id: string) => void;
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

      {brandOptions.length > 0 && (
        <fieldset>
          <legend className="mb-3 text-xs font-medium uppercase tracking-[0.14em] text-ink/45">Brand</legend>
          <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
            {brandOptions.map((b) => (
              <label key={b.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-sm text-ink/80 hover:bg-surface">
                <input type="checkbox" checked={f.brands.includes(b.id)} onChange={() => onToggleBrand(b.id)} className="size-4 rounded accent-ink" />
                <span className="flex-1 truncate">{b.name}</span>
                <span className="text-xs text-ink/40">{b.count}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset>
        <legend className="mb-3 text-xs font-medium uppercase tracking-[0.14em] text-ink/45">Price</legend>
        <div className="space-y-1">
          {[{ id: null as string | null, label: "Any price" }, ...PRICE_RANGES].map((r) => (
            <label key={r.id ?? "any"} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-sm text-ink/80 hover:bg-surface">
              <input
                type="radio"
                name={inDrawer ? "price-drawer" : "price"}
                checked={f.price === r.id && (r.id !== null || f.max === null)}
                onChange={() => onPrice(r.id)}
                className="size-4 accent-ink"
              />
              {r.label}
            </label>
          ))}
          {f.max !== null && <p className="px-1.5 pt-1 text-xs text-ink/50">Showing items up to {formatINR(f.max)}</p>}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-3 text-xs font-medium uppercase tracking-[0.14em] text-ink/45">Discount</legend>
        <div className="space-y-1">
          {[0, ...DISCOUNTS].map((d) => (
            <label key={d} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-sm text-ink/80 hover:bg-surface">
              <input
                type="radio"
                name={inDrawer ? "discount-drawer" : "discount"}
                checked={f.discount === d}
                onChange={() => onDiscount(d)}
                className="size-4 accent-ink"
              />
              {d === 0 ? "Any discount" : `${d}% off or more`}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
