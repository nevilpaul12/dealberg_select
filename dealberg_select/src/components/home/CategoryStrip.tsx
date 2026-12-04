import Image from "next/image";
import Link from "next/link";

import type { CatalogSuperCategory } from "@/types";

/** Categories of the storefront's super categories, straight from the products API. */
export function CategoryStrip({ superCategories }: { superCategories: CatalogSuperCategory[] }) {
  const items = superCategories.flatMap((s) => s.categories.filter((c) => c.productCount > 0));
  return (
    <section id="categories" aria-labelledby="categories-title" className="scroll-mt-36 px-5 pb-6 pt-8 md:px-10 md:pt-10 xl:px-16">
      <h2 id="categories-title" className="sr-only">
        Shop by category
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-6">
        {items.map((cat) => (
          <li key={cat.id}>
            <Link href={`/shop?category=${cat.id}`} className="group flex h-full flex-col overflow-hidden rounded-2xl bg-surface-2">
              <span className="relative block aspect-[5/4] lg:aspect-square">
                {cat.image && (
                  <Image
                    src={cat.image}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 16vw, (min-width: 640px) 33vw, 50vw"
                    className="object-contain p-5 mix-blend-multiply transition-transform duration-300 group-hover:scale-105"
                  />
                )}
              </span>
              <span className="flex flex-1 items-baseline justify-between gap-2 bg-ink px-4 py-3 text-white">
                <span className="text-base font-bold leading-tight">{cat.name}</span>
                <span className="price text-sm">{cat.productCount}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
