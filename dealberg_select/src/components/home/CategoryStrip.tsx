import { ArrowRight, ArrowUpRight } from "lucide-react";
import Image from "next/image";

import { Reveal } from "@/components/Reveal";
import type { CatalogCategory, CatalogSuperCategory } from "@/types";

/** Categories of the storefront's super categories, straight from the products API. */
export function CategoryStrip({ superCategories }: { superCategories: CatalogSuperCategory[] }) {
  const items: (CatalogCategory & { superName: string })[] = superCategories.flatMap((s) =>
    s.categories.filter((c) => c.productCount > 0).map((c) => ({ ...c, superName: s.name }))
  );
  return (
    <section id="categories" aria-labelledby="categories-title" className="scroll-mt-32 px-5 md:px-10 xl:px-16 pb-6 pt-4 md:pb-10">
      <Reveal>
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-ink/45">
              <span className="size-1.5 rounded-full bg-brand-gradient" aria-hidden />
              Categories
            </p>
            <h2 id="categories-title" className="mt-2 font-heading text-2xl font-semibold tracking-[-0.025em] text-ink md:text-3xl">
              Shop by category
            </h2>
          </div>
          <a href="/shop" className="group hidden items-center gap-1 text-sm font-medium text-ink/60 transition hover:text-ink sm:inline-flex">
            Browse all <ArrowRight className="size-3.5 transition group-hover:translate-x-0.5" />
          </a>
        </div>

        <ul className="no-scrollbar -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 md:-mx-10 md:scroll-px-10 md:gap-4 md:px-10 lg:mx-0 lg:scroll-px-0 lg:grid lg:grid-cols-6 lg:overflow-visible lg:px-0">
          {items.map((cat) => (
            <li key={cat.id} className="w-28 shrink-0 snap-start sm:w-32 lg:w-auto">
              <a href={`/shop?category=${cat.id}`} className="group block outline-none">
                <span className="relative block aspect-square overflow-hidden rounded-[22px] bg-white ring-1 ring-black/[0.05] transition duration-500 group-hover:-translate-y-1 group-hover:shadow-[0_18px_32px_-18px_rgba(0,0,0,0.35)] group-hover:ring-black/10 group-focus-visible:ring-2 group-focus-visible:ring-ink">
                  {cat.image && (
                    <Image
                      src={cat.image}
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 200px, 128px"
                      className="object-contain p-4 transition duration-700 ease-out group-hover:scale-110"
                    />
                  )}
                  <span className="absolute inset-0 bg-linear-to-t from-black/25 via-transparent to-transparent opacity-0 transition duration-500 group-hover:opacity-100" />
                  <span className="absolute right-2 top-2 grid size-7 translate-y-1 place-items-center rounded-full bg-white/90 text-ink opacity-0 shadow-sm backdrop-blur transition duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                    <ArrowUpRight className="size-3.5" />
                  </span>
                </span>
                <span className="mt-3 block px-0.5">
                  <span className="block truncate text-sm font-medium text-ink">{cat.name}</span>
                  <span className="block text-xs text-ink/45">
                    {cat.superName} · {cat.productCount}
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}
