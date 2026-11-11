import { Check, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ProductRail } from "@/components/home/ProductRail";
import { ProductExperience } from "@/components/product/ProductExperience";
import { getProductDetails } from "@/data/product-details";
import { CATEGORY_LABEL, getProduct, products, productsByCategory } from "@/data/products";

export function generateStaticParams() {
  return products.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: PageProps<"/product/[id]">): Promise<Metadata> {
  const { id } = await params;
  const product = getProduct(id);
  return { title: product ? `${product.name} — DealBerg Select` : "Product not found — DealBerg Select" };
}

export default async function ProductPage({ params }: PageProps<"/product/[id]">) {
  const { id } = await params;
  const product = getProduct(id);
  if (!product) notFound();

  const details = getProductDetails(product);
  const related = productsByCategory(product.category).filter((p) => p.id !== product.id);

  return (
    <>
      <div className="scroll-mt-32 px-5 md:px-10 xl:px-16 pt-6 md:pt-8">
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1.5 text-sm text-ink/55">
            <li>
              <Link href="/" className="hover:text-ink">
                Home
              </Link>
            </li>
            <ChevronRight className="size-3.5 text-ink/30" aria-hidden />
            <li>
              <Link href={`/shop?category=${product.category}`} className="hover:text-ink">
                {CATEGORY_LABEL[product.category]}
              </Link>
            </li>
            <ChevronRight className="size-3.5 text-ink/30" aria-hidden />
            <li aria-current="page" className="max-w-[60vw] truncate font-medium text-ink">
              {product.name}
            </li>
          </ol>
        </nav>

        <div className="mt-6">
          <ProductExperience product={product} details={details} />
        </div>

        <section className="mt-14 grid gap-10 border-t border-line pt-12 md:mt-20 lg:grid-cols-[1.2fr_1fr] lg:gap-16" aria-label="Product details">
          <div>
            <h2 className="font-heading text-2xl font-bold tracking-tight text-ink">About this product</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-ink/70">{details.description}</p>
            <ul className="mt-6 space-y-3">
              {details.highlights.map((h) => (
                <li key={h} className="flex gap-3 text-sm text-ink/80">
                  <Check className="mt-0.5 size-4 shrink-0 text-success" /> {h}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="font-heading text-2xl font-bold tracking-tight text-ink">Specifications</h2>
            <dl className="mt-4 divide-y divide-line rounded-2xl border border-line">
              {details.specs.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-6 px-5 py-3.5 text-sm">
                  <dt className="text-ink/55">{label}</dt>
                  <dd className="text-right font-medium text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </div>

      {related.length > 0 && (
        <ProductRail
          id="related"
          kicker={CATEGORY_LABEL[product.category]}
          title="You may also need"
          products={related}
          viewAllHref={`/shop?category=${product.category}`}
        />
      )}
    </>
  );
}
