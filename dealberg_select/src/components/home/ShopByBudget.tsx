import { ArrowUpRight } from "lucide-react";

import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/home/SectionHeading";
import { budgetTiles } from "@/data/home";

export function ShopByBudget() {
  return (
    <section id="budget" className="scroll-mt-32 px-5 md:px-10 xl:px-16 py-14 md:py-20">
      <Reveal>
        <SectionHeading title="Shop by budget" kicker="Deals" />
      </Reveal>
      <div className="grid gap-4 sm:grid-cols-3">
        {budgetTiles.map((tile, i) => (
          <Reveal key={tile.amount} delay={i * 0.08}>
            <a
              href={`/shop?max=${tile.max}&sort=price-desc`}
              className="group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border border-line bg-white p-7 transition duration-500 hover:border-ink hover:bg-ink md:p-8"
            >
              <div className="flex items-start justify-between">
                <p className="text-sm text-ink/55 transition group-hover:text-white/60">{tile.note}</p>
                <span className="grid size-10 place-items-center rounded-full border border-line text-ink transition duration-500 group-hover:rotate-45 group-hover:border-white/20 group-hover:text-white">
                  <ArrowUpRight className="size-4.5" />
                </span>
              </div>
              <div className="mt-14">
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-ink/40 transition group-hover:text-white/50">
                  {tile.label}
                </p>
                <p className="mt-1 font-heading text-6xl font-semibold tracking-[-0.04em] text-ink transition group-hover:text-white md:text-7xl">
                  {tile.amount}
                </p>
              </div>
            </a>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
