import Link from "next/link";
import Image from "next/image";

import { ChallengeOnly } from "@/components/ChallengeOnly";
import logo from "@/assets/logo.png";
import { SUPPORT_EMAIL, SUPPORT_PHONE } from "@/data/contact";

const columns = [
  {
    title: "Shop",
    links: [
      ["All products", "/shop"],
      ["Electronics", "/shop?super=6"],
      ["Merchandise", "/shop?super=7"],
      ["Brands", "/#brands"],
    ],
  },
  {
    title: "Your account",
    links: [
      ["Profile", "/account"],
      ["Orders", "/account#orders"],
      ["Wallet", "/account#wallet"],
      ["Price challenges", "/account#challenges"],
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-16 bg-ink text-white">
      <div className="grid gap-10 px-5 py-12 md:px-10 md:py-14 lg:grid-cols-[1.4fr_1fr_1fr_1fr] xl:px-16">
        <div>
          <Link href="/" className="inline-block rounded-xl bg-white px-4 py-3 focus-visible:outline-white">
            <Image src={logo} alt="DealBerg Select" sizes="150px" className="h-11 w-auto" />
          </Link>
          <p className="mt-5 max-w-xs text-base leading-relaxed text-white/85">Genuine products at employee prices. Found it cheaper? Challenge the price.</p>
        </div>
        {columns.map((col) => (
          <div key={col.title}>
            <h2 className="text-lg font-bold">{col.title}</h2>
            <ul className="mt-3 space-y-1">
              {col.links.map(([label, href]) => {
                const item = (
                  <li key={href}>
                    <Link href={href} className="inline-block py-1 text-base text-white/85 underline-offset-4 hover:text-white hover:underline focus-visible:outline-white">
                      {label}
                    </Link>
                  </li>
                );
                // DealBerg staff don't raise price challenges.
                return href === "/account#challenges" ? <ChallengeOnly key={href}>{item}</ChallengeOnly> : item;
              })}
            </ul>
          </div>
        ))}
        <div>
          <h2 className="text-lg font-bold">Need help?</h2>
          <ul className="mt-3 space-y-1 text-base text-white/85">
            <li>
              <a href={`mailto:${SUPPORT_EMAIL}`} className="inline-block py-1 underline-offset-4 hover:text-white hover:underline focus-visible:outline-white">
                {SUPPORT_EMAIL}
              </a>
            </li>
            <li className="py-1">{SUPPORT_PHONE}</li>
            <li className="py-1">Bengaluru, India</li>
          </ul>
        </div>
      </div>
      <p className="border-t border-white/20 px-5 py-5 text-sm text-white/80 md:px-10 xl:px-16">© {new Date().getFullYear()} DealBerg. All rights reserved.</p>
    </footer>
  );
}
