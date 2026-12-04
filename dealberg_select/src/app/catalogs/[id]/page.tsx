// /catalogs/:id — every product in one of the person's catalogs, at their prices.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronRight } from "lucide-react";

import { catalogText } from "@/components/product/catalog-text";
import { ProductCard } from "@/components/product/ProductCard";
import { getCurrentUser } from "@/server/auth/guards";
import { getMyCatalog } from "@/server/services/my-catalogs";
import { getOfferBook } from "@/server/services/offers";

export const metadata: Metadata = { title: "Catalog — DealBerg Select" };

const SIZE = 48;
const pageLink = "inline-flex h-11 items-center rounded-lg border border-line px-6 text-sm font-medium text-ink transition hover:border-brand hover:bg-brand hover:text-white";

export default async function MyCatalogPage({ params, searchParams }: PageProps<"/catalogs/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const me = await getCurrentUser();
  if (!me) redirect(`/?login=1&next=${encodeURIComponent(`/catalogs/${id}`)}`);
  if (!/^\d{1,18}$/.test(id)) notFound();

  const book = await getOfferBook(me);
  if (!book.catalogs.some((c) => c.id === BigInt(id))) notFound(); // not theirs, off, or ended
  const page = Math.max(1, Math.floor(Number(query.page)) || 1);
  const catalog = await getMyCatalog(me, book, BigInt(id), { page: page - 1, size: SIZE });
  const pages = Math.max(1, Math.ceil(catalog.productCount / SIZE));
  if (page > pages) redirect(`/catalogs/${id}`);

  const text = catalogText(catalog);
  const percent = catalog.discountPercent?.toNumber() ?? catalog.coupon?.discountPercent.toNumber();
  return (
    <div className="px-5 py-8 md:px-10 md:py-12 xl:px-16">
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-1.5 text-sm text-ink/70">
          <li>
            <Link href="/" className="hover:text-ink">
              Home
            </Link>
          </li>
          <ChevronRight className="size-3.5 text-ink/70" aria-hidden />
          <li aria-current="page" className="font-medium text-ink">
            {catalog.name}
          </li>
        </ol>
      </nav>

      <header className="mt-6 rounded-2xl bg-brand p-6 text-white md:p-10">
        <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="min-w-0">
            <h1 className="font-heading text-4xl font-extrabold leading-tight [font-stretch:120%] md:text-6xl">{catalog.name}</h1>
            {catalog.description && <p className="mt-3 max-w-2xl text-lg text-white/90">{catalog.description}</p>}
            <p className="mt-3 text-lg text-white/90">
              {catalog.productCount} {catalog.productCount === 1 ? "product" : "products"} from {catalog.payer === "COMPANY" ? "your company" : "DealBerg"}. {text}
            </p>
          </div>
          {percent && (
            <p className="ticket flex w-fit bg-white text-ink [--notch:11rem] [--r:11px]">
              <span className="price w-44 py-5 text-center text-6xl font-extrabold leading-none md:text-7xl">{percent}%</span>
              <span className="ticket-tear w-0.5 text-ink/35" aria-hidden />
              <span className="grid place-items-center px-5 text-xl font-bold">off</span>
            </p>
          )}
        </div>
      </header>

      {catalog.products.length === 0 ? (
        <p className="mt-10 text-center text-sm text-ink/70">No products in this catalog right now.</p>
      ) : (
        <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 3xl:grid-cols-6">
          {catalog.products.map((p) => (
            <li key={p.id}>
              <ProductCard product={p} />
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <nav aria-label="Pages" className="mt-12 flex items-center justify-center gap-4">
          {page > 1 && (
            <Link href={`/catalogs/${id}?page=${page - 1}`} className={pageLink}>
              Previous
            </Link>
          )}
          <span className="text-sm text-ink/70">
            Page {page} of {pages}
          </span>
          {page < pages && (
            <Link href={`/catalogs/${id}?page=${page + 1}`} className={pageLink}>
              Next
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
