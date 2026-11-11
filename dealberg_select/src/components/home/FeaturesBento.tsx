import { ArrowRight, Check, FileText, Link2, Loader2, MapPin, ScanSearch, ShieldCheck, Timer, Truck } from "lucide-react";

import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/home/SectionHeading";

export function FeaturesBento() {
  return (
    <section id="why" className="mx-auto max-w-7xl scroll-mt-32 px-4 py-20 md:py-28">
      <Reveal>
        <SectionHeading
          align="center"
          kicker="Why DealBerg Select"
          title={
            <>
              Procurement that{" "}
              <span className="font-serif font-normal italic tracking-[-0.02em]">works for you</span>
            </>
          }
          description="Enterprise prices out of the box, and a direct line to a better one when you find it."
        />
      </Reveal>

      <div className="grid gap-4 md:grid-cols-6">
        {/* Challenge any price — text + live demo side by side */}
        <Reveal className="min-w-0 md:col-span-4">
          <article className="relative grid h-full overflow-hidden rounded-3xl border border-line bg-surface sm:grid-cols-[1fr_1.1fr]">
            <div className="bg-dot-grid pointer-events-none absolute inset-0 opacity-50" aria-hidden />
            <div className="relative flex flex-col p-7 md:p-8">
              <span className="grid size-10 place-items-center rounded-xl bg-white text-ink shadow-sm ring-1 ring-line">
                <ScanSearch className="size-5" />
              </span>
              <h3 className="mt-6 font-heading text-2xl font-semibold tracking-tight text-ink md:text-[28px]">
                Challenge any price
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink/55">
                Paste a competitor link or name your price. We match specs, shipping and GST, and our
                pricing team sends a counter-offer.
              </p>
              <a
                href="#how"
                className="group mt-auto inline-flex items-center gap-1.5 pt-6 text-sm font-medium text-ink"
              >
                See how it works <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
              </a>
            </div>

            <div className="relative flex items-center p-5 pt-0 sm:p-6 sm:pl-0">
              <div className="w-full rounded-2xl border border-line bg-white p-4 shadow-[0_24px_48px_-24px_rgba(0,0,0,0.2)]" aria-hidden>
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink/45">Price challenge</p>
                  <span className="font-mono text-[10px] text-ink/35">PC-8F2K1A</span>
                </div>
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2.5 text-xs text-ink/60">
                  <Link2 className="size-3.5 shrink-0" />
                  <span className="truncate">marketplace.example/headphones-anc</span>
                </div>
                <ul className="mt-4 space-y-2.5 text-[13px]">
                  {["Listing read & matched", "Landed cost with GST"].map((s) => (
                    <li key={s} className="flex items-center gap-2.5 text-ink/70">
                      <span className="grid size-4.5 place-items-center rounded-full bg-success text-white">
                        <Check className="size-3" />
                      </span>
                      {s}
                    </li>
                  ))}
                  <li className="flex items-center gap-2.5 text-ink">
                    <Loader2 className="size-4.5 animate-spin text-ink/40 motion-reduce:animate-none" />
                    Finding a lower price…
                  </li>
                </ul>
                <div className="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-4">
                  <div>
                    <p className="text-[10px] text-ink/45">Competitor</p>
                    <p className="text-base font-semibold text-ink/35 line-through decoration-sale/60">₹3,899</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-ink/45">DealBerg</p>
                    <p className="text-base font-semibold text-ink">₹3,349</p>
                  </div>
                </div>
              </div>
            </div>
          </article>
        </Reveal>

        {/* Response time */}
        <Reveal delay={0.08} className="md:col-span-2">
          <article className="relative flex h-full flex-col overflow-hidden rounded-3xl bg-ink p-7 text-white md:p-8">
            <div className="bg-dot-grid-dark pointer-events-none absolute inset-0 opacity-60" aria-hidden />
            <div className="relative flex items-center gap-2 text-sm text-white/60">
              <Timer className="size-4" /> Response time
            </div>

            <div className="relative my-6 grid flex-1 place-items-center">
              <div className="relative grid size-40 place-items-center">
                <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
                  <circle cx="50" cy="50" r="44" fill="none" stroke="rgb(255 255 255 / 0.08)" strokeWidth="5" />
                  <circle
                    cx="50"
                    cy="50"
                    r="44"
                    fill="none"
                    stroke="url(#why-ring)"
                    strokeWidth="5"
                    strokeLinecap="round"
                    pathLength={100}
                    strokeDasharray="60 100"
                  />
                  <defs>
                    <linearGradient id="why-ring" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#f97316" />
                      <stop offset="50%" stopColor="#16a34a" />
                      <stop offset="100%" stopColor="#7c3aed" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="text-center">
                  <p className="font-heading text-5xl font-semibold tracking-[-0.04em]">
                    2<span className="text-2xl text-white/50">h</span>
                  </p>
                  <p className="text-[11px] text-white/45">max reply</p>
                </div>
              </div>
            </div>

            <div className="relative">
              <p className="text-sm text-white/60">Admin approval on every price challenge.</p>
              
            </div>
          </article>
        </Reveal>

        <FeatureCard
          delay={0}
          icon={FileText}
          title="GST invoice on every order"
          text="One invoice across offices, billed to your company GSTIN."
          visual={
            <div className="w-full max-w-[240px] rounded-xl border border-line bg-white p-3.5 text-[11px] shadow-[0_16px_32px_-20px_rgba(0,0,0,0.25)]">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-ink">Tax invoice</span>
                <span className="font-mono text-ink/40">DBS-7BURZT</span>
              </div>
              <div className="mt-2.5 space-y-1.5 text-ink/55">
                <div className="flex justify-between">
                  <span>Billed to</span>
                  <span className="text-ink">Your company</span>
                </div>
                <div className="flex justify-between">
                  <span>GSTIN</span>
                  <span className="inline-flex items-center gap-1 text-success">
                    <Check className="size-3" /> Verified
                  </span>
                </div>
                <div className="flex justify-between border-t border-dashed border-line pt-1.5">
                  <span>Offices</span>
                  <span className="text-ink">3 on one invoice</span>
                </div>
              </div>
            </div>
          }
        />

        <FeatureCard
          delay={0.08}
          icon={Truck}
          title="Delivered across India"
          text="Ship to every office from one order. Free delivery above ₹25,000."
          visual={
            <div className="flex w-full max-w-[260px] flex-col gap-3">
              <div className="flex flex-wrap items-center justify-center gap-2">
                {["Bengaluru", "Pune", "Delhi"].map((city) => (
                  <span
                    key={city}
                    className="inline-flex items-center gap-1 rounded-full border border-line bg-white px-2.5 py-1 text-[11px] font-medium text-ink shadow-sm"
                  >
                    <MapPin className="size-3 text-ink/50" /> {city}
                  </span>
                ))}
              </div>
              <span className="mx-auto inline-flex rounded-full bg-ink px-3 py-1 text-[11px] font-medium text-white">
                Free above ₹25,000
              </span>
            </div>
          }
        />

        <FeatureCard
          delay={0.16}
          icon={ShieldCheck}
          title="Verified enterprises only"
          text="Prices and credit terms reserved for registered companies."
          visual={
            <ul className="w-full max-w-[220px] space-y-2">
              {["Company verified", "Enterprise pricing", "Net 30 credit terms"].map((s, i) => (
                <li
                  key={s}
                  className="flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-2 text-[12px] font-medium text-ink shadow-sm"
                  style={{ marginLeft: `${i * 12}px` }}
                >
                  <span className="grid size-4.5 place-items-center rounded-full bg-success text-white">
                    <Check className="size-3" />
                  </span>
                  {s}
                </li>
              ))}
            </ul>
          }
        />
      </div>
    </section>
  );
}

function FeatureCard({
  icon: Icon,
  title,
  text,
  visual,
  delay,
}: {
  icon: typeof FileText;
  title: string;
  text: string;
  visual: React.ReactNode;
  delay: number;
}) {
  return (
    <Reveal delay={delay} className="min-w-0 md:col-span-2">
      <article className="group flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-white transition duration-500 hover:shadow-[0_24px_48px_-28px_rgba(0,0,0,0.25)]">
        <div className="relative grid h-44 place-items-center overflow-hidden border-b border-line bg-surface px-6" aria-hidden>
          <div className="bg-dot-grid pointer-events-none absolute inset-0 opacity-70" />
          <div className="relative flex w-full justify-center transition duration-500 group-hover:-translate-y-1">{visual}</div>
        </div>
        <div className="flex items-start gap-3.5 p-6">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface ring-1 ring-line">
            <Icon className="size-4 text-ink" />
          </span>
          <div>
            <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-ink/55">{text}</p>
          </div>
        </div>
      </article>
    </Reveal>
  );
}
