import { CheckCircle2, MousePointerClick, ScanSearch, Sparkles } from "lucide-react";

import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/home/SectionHeading";

export function HowItWorks() {
  return (
    <section id="how" className="relative scroll-mt-32 overflow-hidden border-y border-line bg-surface/60">
      <div className="px-5 md:px-10 xl:px-16 py-20 md:py-28">
        <Reveal>
          <SectionHeading
            align="center"
            kicker="How it works"
            title={
              <>
                Pick. Check.{" "}
                <span className="font-serif font-normal italic tracking-[-0.02em]">Order or challenge.</span>
              </>
            }
          />
        </Reveal>

        <ol className="relative grid gap-4 md:grid-cols-3">
          <span
            className="absolute left-[16.6%] right-[16.6%] top-[52px] hidden h-px border-t border-dashed border-ink/15 md:block"
            aria-hidden
          />
          <Reveal>
            <Step n="01" icon={MousePointerClick} title="Pick a product" text="Browse 1,000+ products across electronics, fashion and lifestyle." />
          </Reveal>
          <Reveal delay={0.1}>
            <Step n="02" icon={ScanSearch} title="Check the price" text="See the price, the MRP and how much you save before you buy." />
          </Reveal>
          <Reveal delay={0.2}>
            <li className="relative flex h-full flex-col rounded-3xl border border-line bg-white p-7">
              <StepBadge n="03" icon={Sparkles} />
              <h3 className="mt-6 font-heading text-xl font-semibold tracking-tight text-ink">Decide</h3>
              <div className="mt-4 grid gap-2.5">
                <p className="flex items-start gap-2.5 rounded-xl bg-success/8 px-3.5 py-3 text-sm text-ink/80">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                  <span>
                    <span className="font-semibold text-ink">Happy with it?</span> Add to cart or order now.
                  </span>
                </p>
                <p className="flex items-start gap-2.5 rounded-xl bg-surface px-3.5 py-3 text-sm text-ink/80 ring-1 ring-line">
                  <Sparkles className="mt-0.5 size-4 shrink-0 text-ink" />
                  <span>
                    <span className="font-semibold text-ink">Not quite?</span> Challenge the price — reply within 2 hours.
                  </span>
                </p>
              </div>
            </li>
          </Reveal>
        </ol>
      </div>
    </section>
  );
}

function StepBadge({ n, icon: Icon }: { n: string; icon: typeof Sparkles }) {
  return (
    <div className="flex items-center justify-between">
      <span className="relative grid size-12 place-items-center rounded-2xl bg-ink text-white shadow-[0_12px_24px_-12px_rgba(0,0,0,0.6)]">
        <Icon className="size-5" />
      </span>
      <span className="font-mono text-xs text-ink/35">{n}</span>
    </div>
  );
}

function Step({ n, icon, title, text }: { n: string; icon: typeof Sparkles; title: string; text: string }) {
  return (
    <li className="relative flex h-full flex-col rounded-3xl border border-line bg-white p-7">
      <StepBadge n={n} icon={icon} />
      <h3 className="mt-6 font-heading text-xl font-semibold tracking-tight text-ink">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-ink/55">{text}</p>
    </li>
  );
}
