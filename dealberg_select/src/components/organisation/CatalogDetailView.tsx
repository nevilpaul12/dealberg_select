"use client";

// The interactive half of /organisation/catalogs/:id: edit the catalog and manage its products.

import { ArrowLeft, Package, Pencil, Plus, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";

import { audienceText, type Benefit, benefitText, CatalogForm, CatalogStatusBadge, type CatalogView, type CouponOption, limitText } from "@/components/organisation/CatalogsView";
import { IconButton, SearchBox } from "@/components/organisation/EmployeesView";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FieldError, fieldClass, labelClass, primaryButtonClass } from "@/components/ui/form-styles";
import { api, type ApiProductPage, errorMessage } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { showToast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { Product } from "@/types";

type ProductInfo = { name: string; image: string | null; price: number };
/** `offer`: only in older catalogs, where each product has its own. */
export type CatalogProductRow = { productId: string; offer: { type: "FIXED_PRICE" | "PERCENT_OFF"; value: number } | null; product: ProductInfo | null };

/** What the employee pays. Same rule as the server (offer-price.ts), for display only. */
function offerPrice(price: number, row: CatalogProductRow, benefit: Benefit) {
  const percent = benefit.type === "DISCOUNT" ? benefit.percent : row.offer?.type === "PERCENT_OFF" ? row.offer.value : null;
  if (percent !== null) return Math.round(price * (100 - percent)) / 100;
  return row.offer?.type === "FIXED_PRICE" ? Math.min(price, row.offer.value) : price;
}

export type CategoryOption = { id: string; name: string; group: string; productCount: number };

export function CatalogDetailView({
  catalog,
  products,
  teams,
  categories,
  coupons,
  today,
}: {
  catalog: CatalogView;
  products: CatalogProductRow[];
  teams: { id: string; name: string }[];
  categories: CategoryOption[];
  coupons: CouponOption[];
  today: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [adding, setAdding] = useState(false);
  const old = catalog.benefit.type === "PER_PRODUCT";
  const [busyId, setBusyId] = useState<string | null>(null);
  const refresh = () => startTransition(() => router.refresh());

  async function remove(row: CatalogProductRow) {
    setBusyId(row.productId);
    try {
      await api(`/api/catalogs/${catalog.id}/products/${row.productId}`, { method: "DELETE" });
      showToast("Product removed", "info");
      refresh();
    } catch (err) {
      showToast(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <Link href="/organisation/catalogs" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink/70 transition hover:text-ink">
        <ArrowLeft className="size-4" /> All catalogs
      </Link>
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <h2 className="truncate font-heading text-3xl font-extrabold leading-tight text-ink [font-stretch:118%]">{catalog.name}</h2>
            <CatalogStatusBadge status={catalog.status} />
          </div>
          <p className="mt-1 text-sm text-ink/70">
            <span className="font-medium text-ink">{benefitText(catalog.benefit)}</span> · For: {audienceText(catalog)}
          </p>
          <p className="mt-0.5 text-sm text-ink/70">
            {catalog.startsOn ? `From ${catalog.startsOn}` : "From now"} {catalog.endsOn ? `to ${catalog.endsOn}` : "with no end date"}
            {" · "}
            {catalog.limit ? limitText(catalog.limit) : "No limit in this catalog"}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <IconButton label="Edit catalog" onClick={() => setEditing(true)}>
            <Pencil className="size-4" />
          </IconButton>
          <IconButton label="Delete catalog" onClick={() => setDeleting(true)} danger>
            <Trash2 className="size-4" />
          </IconButton>
          <button
            type="button"
            // An older catalog has to choose one rule for all its products first.
            onClick={() => (old ? setEditing(true) : setAdding(true))}
            className="ml-2 inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brand px-5 text-sm font-medium text-white transition hover:bg-brand-deep"
          >
            <Plus className="size-4" /> Add products
          </button>
        </div>
      </div>

      {old && (
        <p className="mt-6 rounded-xl bg-surface px-4 py-3 text-sm text-ink/70">
          Each product here has its own offer, and those keep working. To add products, edit the catalog and choose a discount, a coupon or none.
        </p>
      )}

      <div className={cn("mt-8 overflow-hidden rounded-2xl border border-line transition-opacity", isPending && "opacity-60")} aria-busy={isPending}>
        {products.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Package className="mx-auto size-8 text-ink/70" />
            <p className="mt-3 font-medium text-ink">No products yet</p>
            <p className="mt-1 text-sm text-ink/70">Add a whole category, or products one by one.</p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {products.map((row) => (
              <li key={row.productId} className="flex items-center gap-4 px-4 py-3">
                <Thumb image={row.product?.image ?? null} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{row.product?.name ?? `Product ${row.productId} (not in the store right now)`}</p>
                  {row.product && <ProductPrice price={row.product.price} after={offerPrice(row.product.price, row, catalog.benefit)} />}
                </div>
                <IconButton label={`Remove ${row.product?.name ?? row.productId}`} disabled={busyId === row.productId} onClick={() => void remove(row)} danger>
                  <Trash2 className="size-4" />
                </IconButton>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Dialog open={editing} onOpenChange={(o) => !o && setEditing(false)}>
        <DialogContent className="max-w-lg">
          <DialogTitle>Edit catalog</DialogTitle>
          <DialogDescription>Changes apply to new orders. Orders already placed keep their prices.</DialogDescription>
          <CatalogForm
            catalog={catalog}
            teams={teams}
            coupons={coupons}
            today={today}
            onSaved={() => {
              setEditing(false);
              refresh();
            }}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="max-w-lg">
          <DialogTitle>Add products</DialogTitle>
          <DialogDescription>For these products people get: {benefitText(catalog.benefit)}.</DialogDescription>
          <AddProducts
            catalogId={catalog.id}
            existing={products.map((p) => p.productId)}
            categories={categories}
            onSaved={(message) => {
              setAdding(false);
              showToast(message, "info");
              refresh();
            }}
            onAdded={refresh}
          />
        </DialogContent>
      </Dialog>

      <DeleteDialog
        catalog={catalog}
        open={deleting}
        onClose={() => setDeleting(false)}
        onDeleted={() => {
          showToast("Catalog deleted", "info");
          router.push("/organisation/catalogs");
          router.refresh();
        }}
      />
    </div>
  );
}

function ProductPrice({ price, after }: { price: number; after: number }) {
  if (after >= price) return <p className="text-xs text-ink/70">{formatINR(price)}</p>;
  return (
    <p className="text-xs text-ink/70">
      <span className="line-through">{formatINR(price)}</span> <span className="font-semibold text-success">{formatINR(after)}</span>
    </p>
  );
}

function Thumb({ image }: { image: string | null }) {
  return image ? (
    <Image src={image} alt="" width={44} height={44} className="size-11 shrink-0 rounded-lg bg-white object-contain ring-1 ring-line" />
  ) : (
    <span className="size-11 shrink-0 rounded-lg bg-surface" />
  );
}

type Choice = { id: string } & ProductInfo;

/** The admin may have an offer on a product too: show the price BEFORE any offer. */
const toChoice = (p: Product): Choice => ({ id: p.id, name: p.name, image: p.image, price: p.offer?.listPrice ?? p.price });

// ───────────────────────── Adding products ─────────────────────────

type AddProps = { catalogId: string; existing: string[]; categories: CategoryOption[]; onSaved: (message: string) => void };

function AddProducts({ catalogId, existing, categories, onSaved, onAdded }: AddProps & { onAdded: () => void }) {
  const [mode, setMode] = useState<"category" | "product">("category");
  return (
    <div className="mt-5">
      <div role="group" aria-label="How to add" className="flex rounded-full border border-line bg-surface p-1">
        {(["category", "product"] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
            className={cn("h-9 flex-1 rounded-lg text-sm font-medium transition", mode === m ? "bg-white text-ink shadow-sm" : "text-ink/70 hover:text-ink")}
          >
            {m === "category" ? "By category" : "One by one"}
          </button>
        ))}
      </div>
      {mode === "category" ? (
        <CategoryPicker catalogId={catalogId} existing={existing} categories={categories} onSaved={onSaved} />
      ) : (
        <ProductPicker catalogId={catalogId} existing={existing} onAdded={onAdded} />
      )}
    </div>
  );
}

const PAGE = 100; // the most the products API route returns at once

/** Every product in a category (the route returns them a page at a time). */
async function loadCategory(category: string, signal: AbortSignal): Promise<Choice[]> {
  const byId = new Map<string, Choice>();
  for (let page = 0, total = Infinity; page * PAGE < total; page++) {
    const r = await api<ApiProductPage>(`/api/catalog/products?${new URLSearchParams({ category, size: String(PAGE), page: String(page) })}`, { signal });
    for (const p of r.products) byId.set(p.id, toChoice(p));
    total = r.total;
  }
  return [...byId.values()];
}

const plural = (n: number) => `${n} ${n === 1 ? "product" : "products"}`;

/**
 * Ticked = in the catalog. A category that's new to the catalog starts fully ticked, so the admin
 * unticks what they don't want. One that's partly in starts as it is, so saving again never brings
 * back what was unticked before.
 */
function CategoryPicker({ catalogId, existing, categories, onSaved }: AddProps) {
  const [categoryId, setCategoryId] = useState("");
  const [items, setItems] = useState<Choice[] | null>(null);
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [find, setFind] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inCatalog = useMemo(() => new Set(existing), [existing]);

  function choose(id: string) {
    setCategoryId(id);
    setItems(null);
    setFind("");
    setError(null);
  }

  useEffect(() => {
    if (!categoryId) return;
    const ctrl = new AbortController();
    loadCategory(categoryId, ctrl.signal)
      .then((list) => {
        if (ctrl.signal.aborted) return;
        const already = list.filter((p) => existing.includes(p.id));
        setItems(list);
        setTicked(new Set((already.length ? already : list).map((p) => p.id)));
      })
      .catch((err) => {
        if (!ctrl.signal.aborted) setError(errorMessage(err));
      });
    return () => ctrl.abort();
    // Only a new category reloads the list: a refresh of the page must not undo what's being ticked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryId]);

  const words = find.trim().toLowerCase();
  const shown = items?.filter((p) => p.name.toLowerCase().includes(words)) ?? [];
  const allShown = shown.length > 0 && shown.every((p) => ticked.has(p.id));
  const add = items?.filter((p) => ticked.has(p.id) && !inCatalog.has(p.id)) ?? [];
  const remove = items?.filter((p) => !ticked.has(p.id) && inCatalog.has(p.id)) ?? [];

  const set = (ids: string[], on: boolean) =>
    setTicked((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const r = await api<{ added: number; removed: number }>(`/api/catalogs/${catalogId}/products`, {
        method: "PATCH",
        body: { add: add.map((p) => p.id), remove: remove.map((p) => p.id) },
      });
      onSaved([r.added && `${plural(r.added)} added`, r.removed && `${plural(r.removed)} removed`].filter(Boolean).join(", ") || "Catalog saved");
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  const label = [add.length && `Add ${plural(add.length)}`, remove.length && `${add.length ? "remove" : "Remove"} ${plural(remove.length)}`].filter(Boolean).join(", ");

  return (
    <form onSubmit={save} noValidate className="mt-5 space-y-4">
      <div>
        <label htmlFor="category" className={labelClass}>
          Category
        </label>
        <select id="category" value={categoryId} onChange={(e) => choose(e.target.value)} className={fieldClass}>
          <option value="" disabled>
            {categories.length ? "Choose a category" : "Categories aren't available right now"}
          </option>
          {[...new Set(categories.map((c) => c.group))].map((group) => (
            <optgroup key={group} label={group}>
              {categories
                .filter((c) => c.group === group)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.productCount})
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </div>

      {categoryId && !items && !error && <p className="py-6 text-center text-sm text-ink/70">Loading products…</p>}
      {items && (
        <>
          <p className="text-xs text-ink/70">
            {items.some((p) => inCatalog.has(p.id))
              ? "Ticked products are in this catalog. Tick more to add them, or untick to take them out."
              : "Every product is ticked. Untick the ones you don't want."}
          </p>
          <input type="search" aria-label="Find in this category" placeholder="Find in this category" value={find} onChange={(e) => setFind(e.target.value)} className={fieldClass} />
          <div className="overflow-hidden rounded-xl border border-line">
            <label className="flex cursor-pointer items-center gap-3 border-b border-line bg-surface px-3.5 py-2.5 text-sm font-medium text-ink">
              <input type="checkbox" checked={allShown} disabled={!shown.length} onChange={(e) => set(shown.map((p) => p.id), e.target.checked)} className="size-4 accent-brand" />
              <span className="flex-1">{words ? "Select all found" : "Select all"}</span>
              <span className="text-xs font-normal text-ink/70">
                {items.filter((p) => ticked.has(p.id)).length} of {items.length} ticked
              </span>
            </label>
            <ul className="max-h-72 divide-y divide-line overflow-y-auto">
              {shown.length === 0 && <li className="px-4 py-6 text-center text-sm text-ink/70">No products found</li>}
              {shown.map((p) => (
                <li key={p.id}>
                  <label className="flex cursor-pointer items-center gap-3 px-3.5 py-2 transition hover:bg-surface">
                    <input type="checkbox" checked={ticked.has(p.id)} onChange={(e) => set([p.id], e.target.checked)} className="size-4 shrink-0 accent-brand" />
                    <Thumb image={p.image} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink">{p.name}</span>
                      {inCatalog.has(p.id) && <span className="block text-xs text-ink/70">{ticked.has(p.id) ? "Already added" : "Will be taken out"}</span>}
                    </span>
                    <span className="shrink-0 text-sm text-ink/70">{formatINR(p.price)}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
      <FieldError id="category-error">{error}</FieldError>
      {items && (
        <button type="submit" disabled={saving || (!add.length && !remove.length)} className={primaryButtonClass}>
          {saving ? "Saving…" : label || "Nothing to change"}
        </button>
      )}
    </form>
  );
}

/** Search, and add products one by one. */
function ProductPicker({ catalogId, existing, onAdded }: { catalogId: string; existing: string[]; onAdded: () => void }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Choice[] | null>(null);
  const [added, setAdded] = useState<ReadonlySet<string>>(new Set());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!q) return;
    const ctrl = new AbortController();
    api<ApiProductPage>(`/api/catalog/products?${new URLSearchParams({ q, size: "8" })}`, { signal: ctrl.signal })
      .then((r) => setFound(r.products.map(toChoice)))
      .catch((err) => {
        if (!ctrl.signal.aborted) setError(errorMessage(err));
      });
    return () => ctrl.abort();
  }, [q]);

  async function add(id: string) {
    setBusyId(id);
    setError(null);
    try {
      await api(`/api/catalogs/${catalogId}/products`, { method: "PATCH", body: { add: [id] } });
      setAdded((prev) => new Set(prev).add(id));
      onAdded();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mt-5">
      <div className="flex">
        <SearchBox initial="" onSearch={setQ} label="Search products" placeholder="Search products" />
      </div>
      <FieldError id="product-search-error">{error}</FieldError>
      {q && found && (
        <ul className="mt-4 max-h-80 divide-y divide-line overflow-y-auto rounded-xl border border-line">
          {found.length === 0 && <li className="px-4 py-6 text-center text-sm text-ink/70">No products match your search</li>}
          {found.map((p) => {
            const isIn = existing.includes(p.id) || added.has(p.id);
            return (
              <li key={p.id} className="flex items-center gap-3 px-3.5 py-2.5">
                <Thumb image={p.image} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">{p.name}</span>
                  <span className="block text-xs text-ink/70">{formatINR(p.price)}</span>
                </span>
                <button
                  type="button"
                  disabled={isIn || busyId !== null}
                  onClick={() => void add(p.id)}
                  aria-label={isIn ? `${p.name} is added` : `Add ${p.name}`}
                  className="h-9 shrink-0 rounded-lg border border-line px-4 text-sm font-medium text-ink transition hover:bg-surface disabled:opacity-50"
                >
                  {isIn ? "Added" : "Add"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function DeleteDialog({ catalog, open, onClose, onDeleted }: { catalog: CatalogView; open: boolean; onClose: () => void; onDeleted: () => void }) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setWorking(true);
    try {
      await api(`/api/catalogs/${catalog.id}`, { method: "DELETE" });
      onDeleted();
    } catch (err) {
      setError(errorMessage(err)); // e.g. people have ordered through it
      setWorking(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !working && onClose()}>
      <DialogContent>
        <DialogTitle>Delete {catalog.name}?</DialogTitle>
        <DialogDescription>This can&apos;t be undone. To pause it instead, edit the catalog and turn it off.</DialogDescription>
        <FieldError id="catalog-delete-error">{error}</FieldError>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} disabled={working} className="h-11 rounded-lg border border-line px-5 text-sm font-medium text-ink transition hover:bg-surface">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void confirm()}
            disabled={working}
            className="h-11 rounded-lg bg-sale px-5 text-sm font-semibold text-white transition hover:bg-sale/90 disabled:opacity-60"
          >
            {working ? "Deleting…" : "Delete catalog"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
