"use client";

import { ArrowRight } from "lucide-react";

import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/home/SectionHeading";
import { ProductCard } from "@/components/product/ProductCard";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import type { Product } from "@/types";

const navButton =
  "static size-10 translate-y-0 border border-line bg-white text-ink shadow-none transition hover:border-ink/25 hover:bg-white disabled:opacity-30";

export function ProductRail({
  id,
  title,
  kicker,
  viewAllHref,
  products,
}: {
  id: string;
  title: string;
  kicker?: string;
  products: Product[];
  viewAllHref?: string;
}) {
  return (
    <section id={id} className="scroll-mt-32 px-5 md:px-10 xl:px-16 py-14 md:py-20">
      <Reveal>
      <Carousel opts={{ align: "start", dragFree: true }}>
        <SectionHeading title={title} kicker={kicker}>
          <div className="flex shrink-0 items-center gap-2">
            <a
              href={viewAllHref ?? `/shop?category=${id}`}
              className="group mr-2 hidden items-center gap-1 text-sm font-medium text-ink/70 transition hover:text-ink sm:flex"
            >
              View all <ArrowRight className="size-3.5 transition group-hover:translate-x-0.5" />
            </a>
            <CarouselPrevious className={navButton} />
            <CarouselNext className={navButton} />
          </div>
        </SectionHeading>
        <CarouselContent className="-ml-4 md:-ml-5">
          {products.map((product) => (
            <CarouselItem
              key={product.id}
              className="basis-[68%] pl-4 sm:basis-1/3 md:pl-5 lg:basis-1/4 xl:basis-1/5 2xl:basis-1/6 3xl:basis-1/7"
            >
              <ProductCard product={product} />
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>
      </Reveal>
    </section>
  );
}
