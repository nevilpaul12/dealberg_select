import Link from "next/link";

import { LoginButton } from "@/components/auth/LoginButton";
import { SessionSwitch } from "@/components/auth/SessionSwitch";

const steps = [
  ["Paste the link", "From any online store that sells the same product."],
  ["We check it", "We match the specs and compare the full price, including delivery."],
  ["Get an answer within 2 hours", "If we can do better, the new price is yours."],
];

const primary = "inline-flex h-12 items-center rounded-lg bg-white px-6 text-lg font-semibold text-ink transition-colors hover:bg-surface-2 focus-visible:outline-white";
const secondary = "inline-flex h-12 items-center rounded-lg border-2 border-white/60 px-6 text-lg font-semibold text-white transition-colors hover:border-white hover:bg-white/10 focus-visible:outline-white";

export function ChallengePromo() {
  return (
    <section id="challenge" className="my-8 scroll-mt-36 bg-ink text-white">
      <div className="grid gap-10 px-5 py-12 md:px-10 md:py-16 lg:grid-cols-[1.2fr_1fr] lg:items-center lg:gap-16 xl:px-16">
        <div>
          <h2 className="font-heading text-4xl font-extrabold leading-[1.05] [font-stretch:120%] md:text-6xl">Found it cheaper? Challenge the price.</h2>
          <ol className="mt-8 space-y-4">
            {steps.map(([title, text], i) => (
              <li key={title} className="flex gap-4">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-base font-bold text-ink">{i + 1}</span>
                <span>
                  <span className="block text-lg font-bold leading-9">{title}</span>
                  <span className="block text-base text-white/85">{text}</span>
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-9 flex flex-wrap gap-3">
            <SessionSwitch
              guest={<LoginButton className={primary}>Log in to challenge a price</LoginButton>}
              member={
                <>
                  <Link href="/shop" className={primary}>
                    Find a product
                  </Link>
                  <Link href="/account#challenges" className={secondary}>
                    My price challenges
                  </Link>
                </>
              }
            />
          </div>
        </div>

        {/* An example, so it's hidden from screen readers: the steps already say it. */}
        <div className="mx-auto w-full max-w-md" aria-hidden>
          <p className="mb-3 text-base font-semibold">For example</p>
          <div className="-rotate-2 rounded-2xl bg-[#27272a] p-6">
            <p className="text-base text-white/85">Same headphones on another site</p>
            <p className="price mt-1 text-5xl font-bold text-white/60 line-through decoration-sale decoration-4">₹3,899</p>
          </div>
          <div className="ticket relative -mt-3 ml-6 flex rotate-2 bg-white text-ink [--notch:70%] [--r:12px]">
            <div className="w-[70%] p-6">
              <p className="text-base text-ink/75">Your price after the challenge</p>
              <p className="price mt-1 text-6xl font-extrabold">₹3,349</p>
            </div>
            <span className="ticket-tear w-0.5 text-ink/35" />
            <div className="grid flex-1 place-items-center p-3 text-center">
              <p className="price text-xl font-bold leading-tight text-success">
                ₹550
                <br />
                less
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
