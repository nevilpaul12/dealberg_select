// /brand/:id — one brand's products. The id is the brand id in the DealBerg products API.
import { ArrowDown, ArrowLeft, BadgeCheck, ChevronRight, IndianRupee, Package, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ProductCard } from "@/components/product/ProductCard";
import { formatINR } from "@/lib/format";
import { getBrand, getBrandsWithProducts, queryProducts } from "@/server/catalog";

/** How many products the brand page lists before pointing to the shop. */
const SHOWN = 60;

export async function generateMetadata({ params }: PageProps<"/brand/[id]">): Promise<Metadata> {
  const { id } = await params;
  const brand = await getBrand(id);
  return { title: brand ? `${brand.name} — DealBerg Select` : "Brand not found — DealBerg Select" };
}

export default async function BrandPage({ params }: PageProps<"/brand/[id]">) {
  const { id } = await params;
  const brand = await getBrand(id);
  if (!brand) notFound();
  const [{ products: items, total }, allBrands] = await Promise.all([
    queryProducts({ brands: [id], size: SHOWN }),
    getBrandsWithProducts(),
  ]);
  const from = items.length ? Math.min(...items.map((p) => p.price)) : null;
  const categories = [...new Set(items.map((p) => p.category.name))];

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
            <Link href="/#brands" className="hover:text-ink">
              Brands
            </Link>
          </li>
          <ChevronRight className="size-3.5 text-ink/30" aria-hidden />
          <li aria-current="page" className="font-medium text-ink">
            {brand.name}
          </li>
        </ol>
      </nav>

      <header className="relative mt-6 overflow-hidden rounded-3xl border border-line bg-white p-5 md:p-6">
        <span className="absolute inset-x-0 top-0 h-[2px] bg-brand-gradient opacity-80" aria-hidden />
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center">
          {/* Logo tile */}
          <div className="relative grid h-28 w-full shrink-0 place-items-center overflow-hidden rounded-2xl border border-line bg-surface px-6 sm:w-56 md:h-32" aria-hidden>
            <div className="bg-dot-grid pointer-events-none absolute inset-0 opacity-60" />
            {brand.logo ? (
              <Image src={brand.logo} alt="" width={180} height={80} className="relative h-16 w-auto max-w-[180px] object-contain md:h-20" />
            ) : (
              <span className="relative font-heading text-3xl font-bold text-ink md:text-4xl">{brand.name}</span>
            )}
          </div>

          {/* Details */}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-ink/45">{categories.slice(0, 3).join(" · ") || "Brand"}</p>
            <h1 className="mt-1.5 font-heading text-3xl font-semibold tracking-[-0.03em] text-ink md:text-4xl">{brand.name}</h1>
            <ul className="mt-4 flex flex-wrap gap-2 text-xs">
              {[
                { icon: Package, text: `${total} ${total === 1 ? "product" : "products"}` },
                ...(from !== null ? [{ icon: IndianRupee, text: `From ${formatINR(from)}` }] : []),
                { icon: ShieldCheck, text: "Secure payments" },
                { icon: BadgeCheck, text: "Genuine products" },
              ].map(({ icon: Icon, text }) => (
                <li key={text} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 font-medium text-ink/70">
                  <Icon className="size-3.5 text-ink/45" /> {text}
                </li>
              ))}
            </ul>
          </div>

          {/* Product preview + actions */}
          <div className="flex items-center justify-between gap-5 lg:flex-col lg:items-end">
            {items.length > 0 && (
              <div className="hidden -space-x-4 sm:flex" aria-hidden>
                {items
                  .filter((p) => p.image)
                  .slice(0, 3)
                  .map((p, i) => (
                    <Image
                      key={p.id}
                      src={p.image!}
                      alt=""
                      width={64}
                      height={64}
                      className="size-14 rounded-2xl bg-white object-contain ring-4 ring-white md:size-16"
                      style={{ zIndex: 3 - i }}
                    />
                  ))}
              </div>
            )}
            <div className="flex w-full gap-2 sm:w-auto">
              <a
                href="#brand-products"
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-ink px-4 text-sm font-medium text-white transition hover:bg-brand-deep sm:flex-none"
              >
                Shop products <ArrowDown className="size-4" />
              </a>
              <Link
                href="/#brands"
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-line px-4 text-sm font-medium text-ink/70 transition hover:border-ink/25 hover:text-ink sm:flex-none"
              >
                <ArrowLeft className="size-4" /> All brands
              </Link>
            </div>
          </div>
        </div>
      </header>

      {items.length === 0 ? (
        <p className="mt-10 text-center text-sm text-ink/55">No products from {brand.name} right now.</p>
      ) : (
        <>
          <ul id="brand-products" className="mt-10 grid scroll-mt-28 grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 3xl:grid-cols-6">
            {items.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} />
              </li>
            ))}
          </ul>
          {total > items.length && (
            <div className="mt-10 text-center">
              <Link
                href={`/shop?brand=${brand.id}`}
                className="inline-flex h-11 items-center rounded-full border border-line px-6 text-sm font-medium text-ink transition hover:border-ink hover:bg-ink hover:text-white"
              >
                See all {total} {brand.name} products
              </Link>
            </div>
          )}
        </>
      )}

      <section className="mt-16 border-t border-line pt-10" aria-labelledby="more-brands">
        <h2 id="more-brands" className="text-xs font-medium uppercase tracking-[0.18em] text-ink/45">
          More brands
        </h2>
        <ul className="mt-5 flex flex-wrap gap-2">
          {allBrands
            .filter((b) => b.brand.id !== brand.id)
            .map(({ brand: b }) => (
              <li key={b.id}>
                <Link
                  href={`/brand/${b.id}`}
                  aria-label={b.name}
                  className="group inline-flex h-12 items-center gap-2 rounded-full border border-line bg-white px-5 text-sm font-medium text-ink/75 transition hover:border-ink/40 hover:text-ink hover:shadow-sm"
                >
                  {b.logo && <Image src={b.logo} alt="" width={24} height={24} className="size-6 object-contain opacity-70 grayscale transition group-hover:opacity-100 group-hover:grayscale-0" />}
                  {b.name}
                </Link>
              </li>
            ))}
        </ul>
      </section>
    </div>
  );
}
