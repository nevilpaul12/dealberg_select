import { Mail, MapPin, Phone } from "lucide-react";

import { Logo } from "@/components/Logo";

const SHOP_LINKS: Record<string, string> = {
  "All products": "/shop",
  Electronics: "/shop?category=electronics",
  Appliances: "/shop?category=appliances",
  Fashion: "/shop?category=clothing",
  "Home & Lifestyle": "/shop?category=merchandise",
  Brands: "/#brands",
};

const columns = [
  {
    title: "Shop",
    links: ["All products", "Electronics", "Appliances", "Fashion", "Home & Lifestyle", "Brands"],
  },
  {
    title: "Company",
    links: ["About DealBerg", "How Price Challenge Works", "Become a Partner", "Careers"],
  },
  {
    title: "Help",
    links: ["FAQs", "Shipping & Delivery", "Returns & Replacements", "Payments", "Terms & Privacy"],
  },
];

// lucide-react no longer ships brand icons, so these are minimal inline marks.
const socials = [
  {
    label: "LinkedIn",
    path: "M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.75h4V21H3V9.75Zm6.5 0h3.8v1.6h.06c.53-1 1.83-2.05 3.77-2.05 4.03 0 4.77 2.65 4.77 6.1V21h-4v-4.98c0-1.19-.02-2.72-1.66-2.72-1.66 0-1.92 1.3-1.92 2.63V21h-4V9.75Z",
  },
  {
    label: "Instagram",
    path: "M12 7.3a4.7 4.7 0 1 0 0 9.4 4.7 4.7 0 0 0 0-9.4Zm0 7.75a3.05 3.05 0 1 1 0-6.1 3.05 3.05 0 0 1 0 6.1ZM17.98 7.1a1.1 1.1 0 1 1-2.2 0 1.1 1.1 0 0 1 2.2 0ZM12 3c-2.44 0-2.75.01-3.71.05-3.27.15-5.09 1.96-5.24 5.24C3.01 9.25 3 9.56 3 12s.01 2.75.05 3.71c.15 3.27 1.96 5.09 5.24 5.24.96.04 1.27.05 3.71.05s2.75-.01 3.71-.05c3.27-.15 5.09-1.96 5.24-5.24.04-.96.05-1.27.05-3.71s-.01-2.75-.05-3.71c-.15-3.27-1.96-5.09-5.24-5.24C14.75 3.01 14.44 3 12 3Zm0 1.62c2.4 0 2.69.01 3.64.05 2.44.11 3.58 1.27 3.69 3.69.04.95.05 1.24.05 3.64s-.01 2.69-.05 3.64c-.11 2.42-1.25 3.58-3.69 3.69-.95.04-1.24.05-3.64.05s-2.69-.01-3.64-.05c-2.45-.11-3.58-1.27-3.69-3.69-.04-.95-.05-1.24-.05-3.64s.01-2.69.05-3.64c.11-2.42 1.25-3.58 3.69-3.69.95-.04 1.24-.05 3.64-.05Z",
  },
  {
    label: "X",
    path: "M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.77L17.75 3Zm-1.08 16.17h1.7L7.4 4.73H5.58l11.09 14.44Z",
  },
];

export function Footer() {
  return (
    <footer className="relative mt-24 overflow-hidden border-t border-line bg-white text-ink">
      <div className="px-5 md:px-10 xl:px-16 pt-16 md:pt-20">
        <div className="grid gap-12 lg:grid-cols-[1.3fr_2fr]">
          <div>
            <Logo tagline />
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-ink/55">
              Genuine electronics, fashion and lifestyle products from top brands. Found a better price? Challenge
              it — confirmed in under 2 hours.
            </p>
            <form className="mt-6 flex max-w-sm gap-2" action="#">
              <label htmlFor="newsletter-email" className="sr-only">
                Email
              </label>
              <input
                id="newsletter-email"
                type="email"
                required
                placeholder="Your email for weekly deals"
                className="h-11 min-w-0 flex-1 rounded-full border border-line bg-surface px-4 text-sm text-ink outline-none transition placeholder:text-ink/40 focus:border-ink/30 focus:bg-white focus:ring-4 focus:ring-ink/5"
              />
              <button
                type="submit"
                className="h-11 shrink-0 rounded-full bg-ink px-5 text-sm font-medium text-white transition hover:bg-brand-deep"
              >
                Subscribe
              </button>
            </form>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {columns.map((col) => (
              <div key={col.title}>
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-ink/40">{col.title}</p>
                <ul className="mt-4 space-y-2.5">
                  {col.links.map((link) => (
                    <li key={link}>
                      <a href={SHOP_LINKS[link] ?? "#"} className="text-sm text-ink/65 transition hover:text-ink">
                        {link}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.16em] text-ink/40">Contact</p>
              <ul className="mt-4 space-y-2.5 text-sm text-ink/65">
                <li className="flex items-center gap-2">
                  <Mail className="size-3.5 shrink-0 text-ink/40" /> support@dealberg.com
                </li>
                <li className="flex items-center gap-2">
                  <Phone className="size-3.5 shrink-0 text-ink/40" /> +91 80000 00000
                </li>
                <li className="flex items-center gap-2">
                  <MapPin className="size-3.5 shrink-0 text-ink/40" /> Bengaluru, India
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-16 flex flex-col-reverse gap-5 border-t border-line py-6 md:flex-row md:items-center md:justify-between">
          <p className="text-xs text-ink/45">© {new Date().getFullYear()} DealBerg. All rights reserved.</p>
          <div className="flex gap-2">
            {socials.map((s) => (
              <a
                key={s.label}
                href="#"
                aria-label={s.label}
                className="grid size-9 place-items-center rounded-full border border-line text-ink/60 transition hover:border-ink hover:bg-ink hover:text-white"
              >
                <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden>
                  <path d={s.path} />
                </svg>
              </a>
            ))}
          </div>
        </div>
      </div>

      <p
        className="pointer-events-none select-none bg-linear-to-b from-ink/[0.07] to-transparent bg-clip-text text-center font-heading text-[18vw] font-semibold leading-[0.8] tracking-[-0.06em] text-transparent"
        aria-hidden
      >
        DealBerg
      </p>
    </footer>
  );
}
