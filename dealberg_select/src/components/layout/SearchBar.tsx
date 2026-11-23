"use client";

import { Search, X } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { api, type ApiProductPage } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";

const HINTS = ["headphones", "t-shirts", "backpacks", "smartwatch", "bottles", "speakers"];

export function SearchBar({ className }: { className?: string }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [hint, setHint] = useState(0);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const router = useRouter();
  // Suggestions from the catalogue API: { q, products } so stale answers can be ignored.
  const [found, setFound] = useState<{ q: string; products: ApiProductPage["products"] }>({ q: "", products: [] });
  const q = query.trim();
  const results = found.q === q ? found.products : [];
  const searching = q.length > 0 && found.q !== q;

  useEffect(() => {
    if (!q) return;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      api<ApiProductPage>(`/api/catalog/products?q=${encodeURIComponent(q)}&size=6`, { signal: ctrl.signal })
        .then((page) => setFound({ q, products: page.products }))
        .catch(() => {});
    }, 200); // debounce: wait until typing pauses
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [q]);

  useEffect(() => {
    const id = window.setInterval(() => setHint((h) => (h + 1) % HINTS.length), 2500);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  const showPanel = open && query.trim().length > 0;

  return (
    <div ref={wrapperRef} className={cn("relative w-full", className)}>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (!q) return;
          setOpen(false);
          router.push(`/shop?q=${encodeURIComponent(q)}`);
        }}
        className="flex h-10 items-center gap-2 rounded-full border border-line bg-surface/80 pl-3.5 pr-1 transition focus-within:border-ink/30 focus-within:bg-white focus-within:ring-4 focus-within:ring-ink/5"
      >
        <Search className="size-4.5 shrink-0 text-ink/45" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
          placeholder={`Search ${HINTS[hint]}…`}
          aria-label="Search products"
          role="combobox"
          aria-autocomplete="list"
          aria-controls={listId}
          aria-expanded={showPanel}
          className="h-full min-w-0 flex-1 bg-transparent text-sm font-medium text-ink outline-none placeholder:font-normal placeholder:text-ink/45 [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Clear search"
            className="grid size-7 place-items-center rounded-full text-ink/60 hover:bg-surface-2"
          >
            <X className="size-4" />
          </button>
        )}
        <button
          type="submit"
          className="hidden h-8 rounded-full bg-ink px-3.5 text-xs font-medium text-white transition hover:bg-brand-deep sm:block"
        >
          Search
        </button>
      </form>

      {showPanel && (
        <div
          id={listId}
          className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-line bg-white shadow-[0_16px_40px_-12px_rgba(15,23,42,0.18)]"
        >
          {searching ? (
            <p className="px-4 py-5 text-sm text-ink/50">Searching…</p>
          ) : results.length === 0 ? (
            <p className="px-4 py-5 text-sm text-ink/60">
              No products match “{query}”. Try headphones, t-shirts or bottles.
            </p>
          ) : (
            <ul className="max-h-96 overflow-y-auto py-1.5">
              {results.map((p) => (
                <li key={p.id}>
                  <a
                    href={`/product/${p.id}`}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-3 px-3 py-2 transition hover:bg-surface"
                  >
                    {p.image ? (
                      <Image src={p.image} alt="" width={44} height={44} className="size-11 rounded-lg bg-white object-contain ring-1 ring-line" />
                    ) : (
                      <span className="size-11 rounded-lg bg-surface" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink">{p.name}</span>
                      <span className="text-xs text-ink/55">
                        {[p.brand?.name, p.category.name].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <span className="shrink-0 font-heading text-sm font-semibold text-ink">
                      {formatINR(p.price)}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
          {results.length > 0 && (
            <a
              href={`/shop?q=${encodeURIComponent(q)}`}
              onClick={() => setOpen(false)}
              className="block border-t border-line px-4 py-2.5 text-center text-xs font-semibold text-brand hover:bg-surface"
            >
              See all results for “{q}”
            </a>
          )}
        </div>
      )}
    </div>
  );
}
