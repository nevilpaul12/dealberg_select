import Link from "next/link";

import { SectionHeading } from "@/components/home/SectionHeading";
import { budgetTiles } from "@/data/home";

export function ShopByBudget() {
  return (
    <section id="budget" className="scroll-mt-36 px-5 py-8 md:px-10 md:py-10 xl:px-16">
      <SectionHeading title="Shop by budget" />
      <ul className="grid gap-3 sm:grid-cols-3 md:gap-4">
        {budgetTiles.map((tile) => (
          <li key={tile.amount}>
            <Link href={`/shop?max=${tile.max}&sort=price-desc`} className="group block rounded-2xl bg-ink px-6 py-7 text-white transition-colors hover:bg-brand-deep md:px-8 md:py-9">
              <span className="block text-lg font-medium">{tile.note} under</span>
              <span className="price mt-1 block text-6xl font-extrabold leading-none md:text-7xl">{tile.amount}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
