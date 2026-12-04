"use client";

import Link from "next/link";

import { SectionHeading } from "@/components/home/SectionHeading";
import { ProductCard } from "@/components/product/ProductCard";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import type { Product } from "@/types";

const navButton = "static hidden size-10 translate-y-0 rounded-lg border border-line bg-white text-ink shadow-none transition hover:border-brand hover:bg-white hover:text-brand disabled:opacity-30 sm:grid";

export function ProductRail({
  id,
  title,
  description,
  viewAllHref,
  viewAllLabel = "View all",
  products,
}: {
  id: string;
  title: React.ReactNode;
  description?: string;
  products: Product[];
  viewAllHref?: string;
  viewAllLabel?: string;
}) {
  return (
    <section id={id} className="scroll-mt-36 px-5 py-8 md:px-10 md:py-10 xl:px-16">
      <Carousel opts={{ align: "start", dragFree: true }}>
        <SectionHeading title={title} description={description}>
          <div className="flex shrink-0 items-center gap-2">
            {viewAllHref && (
              <Link href={viewAllHref} className="rounded-lg px-2 py-2 text-base font-semibold text-brand underline-offset-4 hover:underline sm:mr-1">
                {viewAllLabel}
              </Link>
            )}
            <CarouselPrevious className={navButton} />
            <CarouselNext className={navButton} />
          </div>
        </SectionHeading>
        <CarouselContent className="-ml-3 md:-ml-5">
          {products.map((product) => (
            <CarouselItem key={product.id} className="basis-[58%] pl-3 sm:basis-1/3 md:pl-5 lg:basis-1/4 xl:basis-1/5 3xl:basis-1/6">
              <ProductCard product={product} />
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>
    </section>
  );
}
