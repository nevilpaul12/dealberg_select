import Image from "next/image";
import Link from "next/link";

import { SectionHeading } from "@/components/home/SectionHeading";
import { formatINR } from "@/lib/format";
import type { CatalogBrand } from "@/types";

export type BrandTile = { brand: CatalogBrand; count: number; from: number };

/** Brands that have products in the catalogue (built on the server from the products API). */
export function BrandWall({ brands }: { brands: BrandTile[] }) {
  return (
    <section id="brands" className="scroll-mt-36 border-y border-line bg-surface px-5 py-10 md:px-10 md:py-14 xl:px-16">
      <SectionHeading title="Shop by brand" />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-5">
        {brands.map(({ brand, count, from }) => (
          <li key={brand.id}>
            <Link href={`/brand/${brand.id}`} className="group flex h-full flex-col rounded-2xl border-2 border-transparent bg-white p-5 transition-colors hover:border-brand">
              <span className="flex h-16 items-center">
                {brand.logo ? (
                  <Image src={brand.logo} alt="" width={140} height={56} className="h-14 w-auto max-w-[140px] object-contain" />
                ) : (
                  <span className="truncate text-2xl font-bold">{brand.name}</span>
                )}
              </span>
              <span className="mt-3 truncate text-lg font-semibold text-ink underline-offset-4 group-hover:underline">{brand.name}</span>
              <span className="text-sm text-ink/75">
                {count} {count === 1 ? "product" : "products"} from {formatINR(from)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-base text-ink/75">
        Don’t see your brand?{" "}
        <a href="mailto:support@dealberg.com?subject=Brand%20request" className="font-semibold text-brand underline underline-offset-4">
          Ask us for it
        </a>
      </p>
    </section>
  );
}
