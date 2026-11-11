import { ArrowDown, ArrowLeft, BadgeCheck, ChevronRight, IndianRupee, Package, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { BrandLogo } from "@/components/BrandLogo";
import { ProductCard } from "@/components/product/ProductCard";
import { brands, getBrand } from "@/data/brands";
import { productsByBrand } from "@/data/products";
import { formatINR, unsplash } from "@/lib/format";
import { cn } from "@/lib/utils";

export function generateStaticParams() {
  return brands.map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }: PageProps<"/brand/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const brand = getBrand(slug);
  return { title: brand ? `${brand.name} — DealBerg Select` : "Brand not found — DealBerg Select" };
}

export default async function BrandPage({ params }: PageProps<"/brand/[slug]">) {
  const { slug } = await params;
  const brand = getBrand(slug);
  if (!brand) notFound();
  const items = productsByBrand(slug);
  const from = items.length ? Math.min(...items.map((p) => p.price)) : null;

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
          <div
            className="relative grid h-28 w-full shrink-0 place-items-center overflow-hidden rounded-2xl border border-line bg-surface px-6 sm:w-56 md:h-32"
            aria-hidden
          >
            <div className="bg-dot-grid pointer-events-none absolute inset-0 opacity-60" />
            <span className="relative flex max-w-full justify-center">
              <BrandLogo
                slug={brand.slug}
                imgClassName="h-12 max-w-[180px] object-center md:h-14"
                wordmarkClassName="text-3xl text-ink md:text-4xl"
              />
            </span>
          </div>

          {/* Details */}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-ink/45">{brand.tagline}</p>
            <h1 className="mt-1.5 font-heading text-3xl font-semibold tracking-[-0.03em] text-ink md:text-4xl">{brand.name}</h1>
            <ul className="mt-4 flex flex-wrap gap-2 text-xs">
              {[
                { icon: Package, text: `${items.length} ${items.length === 1 ? "product" : "products"}` },
                ...(from !== null ? [{ icon: IndianRupee, text: `From ${formatINR(from)}` }] : []),
                { icon: ShieldCheck, text: "Secure payments" },
                { icon: BadgeCheck, text: "Genuine products" },
              ].map(({ icon: Icon, text }) => (
                <li
                  key={text}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 font-medium text-ink/70"
                >
                  <Icon className="size-3.5 text-ink/45" /> {text}
                </li>
              ))}
            </ul>
          </div>

          {/* Product preview + actions */}
          <div className="flex items-center justify-between gap-5 lg:flex-col lg:items-end">
            {items.length > 0 && (
              <div className="hidden -space-x-4 sm:flex" aria-hidden>
                {items.slice(0, 3).map((p, i) => (
                  <Image
                    key={p.id}
                    src={unsplash(p.images[0], 160)}
                    alt=""
                    width={64}
                    height={64}
                    className="size-14 rounded-2xl object-cover ring-4 ring-white md:size-16"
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
        <ul id="brand-products" className="mt-10 grid scroll-mt-28 grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 3xl:grid-cols-6">
          {items.map((p) => (
            <li key={p.id}>
              <ProductCard product={p} />
            </li>
          ))}
        </ul>
      )}

      <section className="mt-16 border-t border-line pt-10" aria-labelledby="more-brands">
        <h2 id="more-brands" className="text-xs font-medium uppercase tracking-[0.18em] text-ink/45">
          More brands
        </h2>
        <ul className="mt-5 flex flex-wrap gap-2">
          {brands
            .filter((b) => b.slug !== brand.slug && productsByBrand(b.slug).length > 0)
            .map((b) => (
              <li key={b.slug}>
                <Link
                  href={`/brand/${b.slug}`}
                  aria-label={b.name}
                  className={cn(
                    "group inline-flex h-12 items-center rounded-full border border-line bg-white px-5 text-ink transition hover:border-ink/40 hover:shadow-sm"
                  )}
                >
                  <BrandLogo
                    slug={b.slug}
                    imgClassName="h-6 max-w-[110px] opacity-70 grayscale transition group-hover:opacity-100 group-hover:grayscale-0"
                    wordmarkClassName="text-base"
                  />
                </Link>
              </li>
            ))}
        </ul>
      </section>
    </div>
  );
}
