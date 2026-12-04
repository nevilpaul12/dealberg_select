// Product page — a Server Component: it reads the catalogue on the server (no client fetch),
// so the page arrives fully rendered. Rendered on request, since products come from the
// DealBerg products API and can change at any time.
import { Check, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ProductRail } from "@/components/home/ProductRail";
import { ProductExperience } from "@/components/product/ProductExperience";
import { getCurrentUser } from "@/server/auth/guards";
import { getProduct, queryProducts } from "@/server/catalog";
import { getOfferBook } from "@/server/services/offers";

export async function generateMetadata({ params }: PageProps<"/product/[id]">): Promise<Metadata> {
  const { id } = await params;
  const product = await getProduct(id);
  return { title: product ? `${product.name} — DealBerg Select` : "Product not found — DealBerg Select" };
}

export default async function ProductPage({ params }: PageProps<"/product/[id]">) {
  const { id } = await params;
  const book = await getOfferBook(await getCurrentUser());
  const product = await getProduct(id, book);
  if (!product) notFound();

  const related = (await queryProducts({ category: product.category.id, size: 13 }, book)).products.filter((p) => p.id !== product.id).slice(0, 12);
  const specs: [string, string][] = [
    ...(product.brand ? ([["Brand", product.brand.name]] as [string, string][]) : []),
    ...product.specs.filter(([label]) => label.toLowerCase() !== "brand"),
    ...(product.sku ? ([["SKU", product.sku]] as [string, string][]) : []),
    ...(product.hsnCode ? ([["HSN code", product.hsnCode]] as [string, string][]) : []),
    ["GST", `${product.taxRate}% (included in price)`],
  ];

  return (
    <>
      <div className="scroll-mt-36 px-5 md:px-10 xl:px-16 pt-6 md:pt-8">
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1.5 text-sm text-ink/70">
            <li>
              <Link href="/" className="hover:text-ink">
                Home
              </Link>
            </li>
            <ChevronRight className="size-3.5 text-ink/70" aria-hidden />
            <li>
              <Link href={`/shop?super=${product.superCategory.id}`} className="hover:text-ink">
                {product.superCategory.name}
              </Link>
            </li>
            <ChevronRight className="size-3.5 text-ink/70" aria-hidden />
            <li>
              <Link href={`/shop?category=${product.category.id}`} className="hover:text-ink">
                {product.category.name}
              </Link>
            </li>
            <ChevronRight className="size-3.5 text-ink/70" aria-hidden />
            <li aria-current="page" className="max-w-[50vw] truncate font-medium text-ink">
              {product.name}
            </li>
          </ol>
        </nav>

        <div className="mt-6">
          <ProductExperience product={product} />
        </div>

        <section className="mt-14 grid gap-10 border-t border-line pt-12 md:mt-20 lg:grid-cols-[1.2fr_1fr] lg:gap-16" aria-label="Product details">
          <div>
            <h2 className="font-heading text-2xl font-bold tracking-tight text-ink">About this product</h2>
            {product.description ? (
              <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-ink/70">{product.description}</p>
            ) : (
              <p className="mt-3 text-[15px] text-ink/70">Genuine, brand-new product with full manufacturer warranty.</p>
            )}
            {product.keyFeatures.length > 0 && (
              <ul className="mt-6 space-y-3">
                {product.keyFeatures.map((h) => (
                  <li key={h} className="flex gap-3 text-sm text-ink/80">
                    <Check className="mt-0.5 size-4 shrink-0 text-success" /> {h}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h2 className="font-heading text-2xl font-bold tracking-tight text-ink">Specifications</h2>
            <dl className="mt-4 divide-y divide-line rounded-2xl border border-line">
              {specs.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-6 px-5 py-3.5 text-sm">
                  <dt className="shrink-0 text-ink/70">{label}</dt>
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
          title="You may also like"
          products={related}
          viewAllHref={`/shop?category=${product.category.id}`}
        />
      )}
    </>
  );
}
