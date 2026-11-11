import { ArrowRight, BadgeCheck, Link2, ScanSearch, Timer } from "lucide-react";
import Link from "next/link";

import { Reveal } from "@/components/Reveal";
import { LoginButton } from "@/components/auth/LoginButton";
import { SessionSwitch } from "@/components/auth/SessionSwitch";

const steps = [
  { icon: Link2, title: "Paste the link", text: "Found it cheaper? Drop the product link." },
  { icon: ScanSearch, title: "We check it", text: "Specs and delivery cost matched fairly." },
  { icon: Timer, title: "Reply in < 2 hrs", text: "Admin-approved counter-offer, fast." },
];

export function ChallengePromo() {
  return (
    <section id="challenge" className="scroll-mt-32 px-5 md:px-10 xl:px-16 py-14 md:py-20">
      <Reveal>
        <div className="relative grid grid-cols-1 gap-12 overflow-hidden rounded-[32px] bg-ink px-6 py-12 text-white md:px-14 md:py-16 lg:grid-cols-[1.1fr_1fr] lg:items-center">
          <div className="bg-dot-grid-dark pointer-events-none absolute inset-0" aria-hidden />
          <span className="absolute -right-32 -top-32 size-96 rounded-full bg-glow/30 blur-3xl" aria-hidden />
          <span className="absolute -bottom-40 left-1/4 size-80 rounded-full bg-[#e11d48]/15 blur-3xl" aria-hidden />

          <div className="relative min-w-0">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/75 backdrop-blur">
              <span className="size-1.5 rounded-full bg-brand-gradient" /> Only on DealBerg Select
            </span>
            <h2 className="mt-6 font-heading text-4xl font-semibold leading-[1.04] tracking-[-0.035em] md:text-[56px]">
              Found a lower price?{" "}
              <span className="font-serif font-normal italic tracking-[-0.02em] text-white/70">Challenge it.</span>
            </h2>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-white/60">
              Anyone with a DealBerg account can challenge a price. We&apos;ll beat it or match it — confirmed in under 2 hours.
              50+ products re-priced for customers this month.
            </p>

            <ol className="mt-10 grid gap-3 sm:grid-cols-3">
              {steps.map(({ icon: Icon, title, text }, i) => (
                <li key={title} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur">
                  <div className="flex items-center justify-between">
                    <Icon className="size-4.5 text-white/80" />
                    <span className="font-mono text-[11px] text-white/35">0{i + 1}</span>
                  </div>
                  <p className="mt-4 text-sm font-semibold">{title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-white/55">{text}</p>
                </li>
              ))}
            </ol>

            <div className="mt-10">
              <SessionSwitch
                guest={
                  <div className="flex flex-wrap gap-3">
                    <LoginButton className="group inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-sm font-medium text-ink transition hover:bg-white/90">
                      Create free account <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
                    </LoginButton>
                    <LoginButton className="inline-flex h-12 items-center rounded-full border border-white/20 px-6 text-sm font-medium text-white transition hover:border-white/50 hover:bg-white/5">Log in</LoginButton>
                  </div>
                }
                member={
                  <div className="flex flex-wrap gap-3">
                    <a href="/shop" className="group inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-sm font-medium text-ink transition hover:bg-white/90">
                      Find a product to challenge <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
                    </a>
                    <Link href="/account#challenges" className="inline-flex h-12 items-center rounded-full border border-white/20 px-6 text-sm font-medium text-white transition hover:border-white/50 hover:bg-white/5">
                      My price challenges
                    </Link>
                  </div>
                }
              />
            </div>
          </div>

          {/* Illustrative challenge card */}
          <div className="relative mx-auto w-full min-w-0 max-w-md" aria-hidden>
            <div className="absolute -inset-px rounded-[26px] bg-linear-to-b from-white/25 to-white/0" />
            <div className="relative rounded-3xl bg-white p-6 text-ink shadow-[0_40px_80px_-24px_rgba(0,0,0,0.6)]">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-ink/45">Price challenge</p>
                <span className="font-mono text-[11px] text-ink/40">PC-8F2K1A</span>
              </div>
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2.5 text-xs text-ink/65">
                <Link2 className="size-4 shrink-0" />
                <span className="min-w-0 truncate">https://www.marketplace.in/wireless-headphones-anc…</span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-line p-3.5">
                  <p className="text-[11px] text-ink/50">Competitor (landed)</p>
                  <p className="mt-1 font-heading text-2xl font-semibold tracking-tight text-ink/35 line-through decoration-sale/70 decoration-2">
                    ₹3,899
                  </p>
                </div>
                <div className="rounded-2xl bg-ink p-3.5 text-white">
                  <p className="text-[11px] text-white/60">DealBerg Select</p>
                  <p className="mt-1 font-heading text-2xl font-semibold tracking-tight">
                    ₹3,349
                  </p>
                </div>
              </div>
              <ul className="mt-5 space-y-2.5">
                {["Link read & product matched", "Delivery cost compared", "Pricing team approved"].map((s) => (
                  <li key={s} className="flex items-center gap-2.5 text-xs font-medium text-ink/75">
                    <BadgeCheck className="size-4 text-success" /> {s}
                  </li>
                ))}
              </ul>
              <div className="mt-5 flex items-center justify-between rounded-xl bg-surface px-4 py-3">
                <span className="text-xs text-ink/55">Confirmed in</span>
                <span className="font-heading text-sm font-semibold text-ink">1h 12m</span>
              </div>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
