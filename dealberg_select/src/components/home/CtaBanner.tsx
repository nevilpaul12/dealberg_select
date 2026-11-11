import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { Reveal } from "@/components/Reveal";
import { LoginButton } from "@/components/auth/LoginButton";
import { SessionSwitch } from "@/components/auth/SessionSwitch";

export function CtaBanner() {
  return (
    <section className="px-5 md:px-10 xl:px-16 pb-8 pt-20 md:pt-28">
      <Reveal>
        <div className="relative overflow-hidden rounded-[32px] bg-ink px-6 py-16 text-center text-white md:px-16 md:py-24">
          <div className="bg-dot-grid-dark pointer-events-none absolute inset-0" aria-hidden />
          <div
            className="pointer-events-none absolute -bottom-40 left-1/2 h-80 w-[720px] -translate-x-1/2 rounded-full opacity-40 blur-3xl"
            style={{ background: "conic-gradient(from 180deg, #e11d48, #f97316, #eab308, #16a34a, #2563eb, #7c3aed, #e11d48)" }}
            aria-hidden
          />
          <div className="relative mx-auto max-w-2xl">
            <h2 className="font-heading text-4xl font-semibold leading-[1.05] tracking-[-0.035em] md:text-6xl">
              Stop overpaying.{" "}
              <span className="font-serif font-normal italic tracking-[-0.02em] text-white/75">Start challenging.</span>
            </h2>
            <p className="mx-auto mt-5 max-w-lg text-base text-white/60">
              Genuine products from top brands at better prices — and a better deal whenever you find one.
            </p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <a
                href="/shop"
                className="group inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-sm font-medium text-ink transition hover:bg-white/90"
              >
                Start shopping <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
              </a>
              <SessionSwitch
                guest={
                  <LoginButton className="inline-flex h-12 items-center rounded-full border border-white/20 px-6 text-sm font-medium text-white transition hover:border-white/50 hover:bg-white/5">
                    Create free account
                  </LoginButton>
                }
                member={
                  <Link href="/account#orders" className="inline-flex h-12 items-center rounded-full border border-white/20 px-6 text-sm font-medium text-white transition hover:border-white/50 hover:bg-white/5">
                    View my orders
                  </Link>
                }
              />
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
