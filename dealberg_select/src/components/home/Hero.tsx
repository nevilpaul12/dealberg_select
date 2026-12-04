"use client";

import { ArrowRight, PlayCircle } from "lucide-react";

import Link from "next/link";

import { MemberPricingNote } from "@/components/MemberPricingNote";
import { HeroBanner } from "@/components/home/HeroBanner";
import { heroBanners } from "@/data/hero-banners";
import { openTour } from "@/lib/tour";

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="bg-dot-grid pointer-events-none absolute inset-0" aria-hidden />

      <div className="relative grid items-center gap-12 px-5 md:px-10 xl:px-16 pb-10 pt-8 md:pb-14 md:pt-12 lg:grid-cols-[1.05fr_1fr] lg:gap-10">
        <div>
          <h1
            className="font-heading text-[44px] font-semibold leading-[1.02] tracking-[-0.04em] text-ink sm:text-6xl lg:text-[76px]"
          >
            Shop smart.
            <br />
            Pay less.
            <br />
            <span className="font-serif text-[1.08em] font-normal italic tracking-[-0.02em] text-ink/80">
              Or challenge it.
            </span>
          </h1>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-ink/70 md:text-lg">
            Genuine electronics, fashion and lifestyle picks from top brands. Found it cheaper somewhere else?
            Paste the link and our pricing team comes back within 2 hours.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/shop"
              className="group inline-flex h-12 items-center gap-2 rounded-lg bg-brand px-6 text-base font-semibold text-white transition hover:bg-brand-deep"
            >
              Start shopping <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
            </Link>
            <button
              type="button"
              onClick={openTour}
              className="inline-flex h-12 items-center gap-2 rounded-lg border border-line bg-white px-6 text-base font-semibold text-ink transition hover:border-ink/20 hover:bg-surface"
            >
              <PlayCircle className="size-4" /> How it works
            </button>
          </div>

          <MemberPricingNote className="mt-8" />

          <dl className="mt-10 grid max-w-lg grid-cols-3 gap-6 border-t border-line pt-6">
            {[
              ["1,000+", "Products"],
              ["< 2 hrs", "Price challenge reply"],
              ["50+", "Prices beaten this month"],
            ].map(([value, label]) => (
              <div key={label}>
                <dt className="sr-only">{label}</dt>
                <dd className="font-heading text-2xl font-semibold tracking-tight text-ink md:text-3xl">{value}</dd>
                <dd className="mt-1 text-xs text-ink/70">{label}</dd>
              </div>
            ))}
          </dl>
        </div>

        <HeroBanner slides={heroBanners} />
      </div>
    </section>
  );
}
