"use client";

import { ArrowRight, ArrowUpRight, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import Image from "next/image";

import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/home/SectionHeading";
import { formatINR } from "@/lib/format";
import type { CatalogBrand } from "@/types";

export type BrandTile = { brand: CatalogBrand; count: number; from: number };
import { cn } from "@/lib/utils";

// Collapsed view shows exactly one row: 2 tiles on phones, 3 on small tablets, 6 on desktop.
const collapsedClass = (i: number) =>
  i < 2 ? undefined : i === 2 ? "hidden sm:block" : i < 6 ? "hidden lg:block" : "hidden";

/** Brands that have products in the catalogue (built on the server from the products API). */
export function BrandWall({ brands: withStock }: { brands: BrandTile[] }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <section id="brands" className="scroll-mt-32 px-5 py-14 md:px-10 md:py-20 xl:px-16">
      <Reveal>
        <SectionHeading
          kicker="Brands"
          title={
            <>
              Shop by{" "}
              <span className="font-serif font-normal italic tracking-[-0.02em]">brand</span>
            </>
          }
          description="Genuine products from the brands you love, at better prices."
        >
          <span className="hidden text-sm text-ink/50 sm:block">{withStock.length} brands</span>
        </SectionHeading>
      </Reveal>

      <ul id="brand-grid" className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-6">
        {withStock.map(({ brand, count, from }, i) => (
          <li key={brand.id} className={cn(!expanded && collapsedClass(i))}>
            <Reveal delay={expanded ? Math.min(Math.max(i - 6, 0), 11) * 0.03 : i * 0.03}>
              <Link
                href={`/brand/${brand.id}`}
                className="group relative flex h-44 flex-col justify-between overflow-hidden rounded-3xl border border-line bg-white p-5 transition duration-500 hover:-translate-y-0.5 hover:border-ink/30 hover:shadow-[0_20px_40px_-24px_rgba(0,0,0,0.35)]"
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="text-[11px] text-ink/45">Shop the range</span>
                  <ArrowUpRight className="size-4 shrink-0 text-ink/25 transition duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" />
                </span>
                <span className="flex h-12 items-center">
                  {brand.logo ? (
                    <Image
                      src={brand.logo}
                      alt={brand.name}
                      width={120}
                      height={48}
                      className="h-12 w-auto max-w-[120px] object-contain opacity-80 grayscale transition duration-500 group-hover:opacity-100 group-hover:grayscale-0"
                    />
                  ) : (
                    <span className="truncate font-heading text-2xl font-bold tracking-tight text-ink/75 transition group-hover:text-ink">{brand.name}</span>
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-medium text-ink/80">{brand.name}</span>
                  <span className="block truncate text-[11px] text-ink/45">
                    {count} {count === 1 ? "product" : "products"} · from {formatINR(from)}
                  </span>
                </span>
              </Link>
            </Reveal>
          </li>
        ))}
      </ul>

      <div className="mt-6 flex justify-center">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls="brand-grid"
          onClick={() => {
            setExpanded((v) => !v);
            // When collapsing from far down the list, bring the section heading back into view.
            if (expanded) {
              const top = document.getElementById("brands")?.getBoundingClientRect().top ?? 0;
              if (top < 0) document.getElementById("brands")?.scrollIntoView({ behavior: "smooth" });
            }
          }}
          className="group inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-5 text-sm font-medium text-ink transition hover:border-ink hover:bg-ink hover:text-white"
        >
          {expanded ? "Show fewer brands" : `Show all ${withStock.length} brands`}
          <ChevronDown className={cn("size-4 transition duration-300", expanded && "rotate-180")} />
        </button>
      </div>

      <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-ink/40">
        Don’t see your brand?{" "}
        <a href="mailto:support@dealberg.com?subject=Brand%20request" className="group inline-flex items-center gap-1 font-medium text-ink/70 hover:text-ink">
          Request it <ArrowRight className="size-3 transition group-hover:translate-x-0.5" />
        </a>
      </p>
    </section>
  );
}
