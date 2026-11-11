import { Star } from "lucide-react";

import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/home/SectionHeading";
import { testimonials } from "@/data/home";

export function Testimonials() {
  return (
    <section className="py-14 md:py-20">
      <div className="px-5 md:px-10 xl:px-16">
        <Reveal>
          <SectionHeading
            align="center"
            kicker="Reviews"
            title={
              <>
                Loved by{" "}
                <span className="font-serif font-normal italic tracking-[-0.02em]">smart shoppers</span>
              </>
            }
          />
        </Reveal>
        <div className="grid gap-4 md:grid-cols-3">
          {testimonials.map((t, i) => (
            <Reveal key={t.name} delay={i * 0.08}>
              <figure className="flex h-full flex-col rounded-3xl border border-line bg-white p-7 transition duration-500 hover:-translate-y-1 hover:shadow-[0_24px_48px_-24px_rgba(0,0,0,0.2)]">
                <div className="flex gap-0.5 text-ink" aria-label="5 out of 5 stars">
                  {Array.from({ length: 5 }).map((_, s) => (
                    <Star key={s} className="size-3.5 fill-current" />
                  ))}
                </div>
                <blockquote className="mt-5 flex-1 text-[15px] leading-relaxed text-ink/80">“{t.quote}”</blockquote>
                <figcaption className="mt-6 flex items-center gap-3 border-t border-line pt-5">
                  <span className="grid size-10 place-items-center rounded-full bg-surface-2 text-xs font-semibold text-ink">
                    {t.name
                      .split(" ")
                      .map((p) => p[0])
                      .join("")}
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-ink">{t.name}</span>
                    <span className="block text-xs text-ink/50">
                      {t.location}
                    </span>
                  </span>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>

    </section>
  );
}
