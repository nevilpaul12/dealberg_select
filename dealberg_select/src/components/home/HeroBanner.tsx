"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Pause, Play } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

import { PRODUCT_IMAGES as IMG, getProduct, productsByCategory } from "@/data/products";
import { formatINR, unsplash } from "@/lib/format";
import { cn } from "@/lib/utils";

/** How long each banner stays up. */
export const SLIDE_MS = 8000;

const minPrice = (prices: number[]) => Math.min(...prices);

const SLIDES = [
  {
    category: "Electronics",
    title: "Upgrade your tech",
    caption: "Phones, laptops, TVs & audio",
    from: minPrice(productsByCategory("electronics").map((p) => p.price)),
    image: IMG.deskGadgets,
    href: "/shop?category=electronics",
  },
  {
    category: "Appliances",
    title: "Upgrade your home",
    caption: "Refrigerators, washing machines & kitchen appliances",
    from: minPrice(productsByCategory("appliances").map((p) => p.price)),
    image: IMG.washerFront,
    href: "/shop?category=appliances",
  },
  {
    category: "Fashion",
    title: "Wear what you love",
    caption: "Tees, hoodies, shirts & jackets",
    from: minPrice(productsByCategory("clothing").map((p) => p.price)),
    image: IMG.shirtsFolded,
    href: "/shop?category=clothing",
  },
  {
    category: "Home & Lifestyle",
    title: "Everyday essentials",
    caption: "Mugs, bottles, bags & stationery",
    from: minPrice(productsByCategory("merchandise").map((p) => p.price)),
    image: IMG.backpackNavy,
    href: "/shop?category=merchandise",
  },
  {
    category: "Gift sets",
    title: "Gifting, sorted",
    caption: "Curated gift boxes for every occasion",
    from: getProduct("m7")?.price ?? 0,
    image: IMG.giftBox,
    href: "/product/m7",
  },
  {
    category: "Work from home",
    title: "Upgrade your desk",
    caption: "Keyboards, mice & desk accessories",
    from: minPrice(["e5", "e6"].map((id) => getProduct(id)?.price ?? Infinity)),
    image: IMG.deskSetup,
    href: "/shop?category=electronics",
  },
];

export function HeroBanner() {
  const reduceMotion = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [userPaused, setUserPaused] = useState<boolean | null>(null);
  const [hovering, setHovering] = useState(false);
  const [keyboardFocus, setKeyboardFocus] = useState(false);

  // The visitor's explicit choice (reduced-motion visitors start paused; they can still press play),
  // plus a temporary hold while the pointer or keyboard focus is on the banner.
  const userChoicePaused = userPaused ?? !!reduceMotion;
  const paused = userChoicePaused || hovering || keyboardFocus;

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % SLIDES.length), SLIDE_MS);
    return () => window.clearInterval(id);
  }, [paused]);

  const slide = SLIDES[index]!;

  return (
    <div
      className="relative mx-auto w-full max-w-[560px]"
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onFocus={(e) => e.target.matches(":focus-visible") && setKeyboardFocus(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setKeyboardFocus(false)}
    >
      <section
        aria-roledescription="carousel"
        aria-label="Shop by category"
        className="relative aspect-[4/4.4] overflow-hidden rounded-[32px] bg-ink shadow-[0_40px_80px_-32px_rgba(0,0,0,0.45)] ring-1 ring-black/5"
      >
        {/* All images stay mounted so each change is an instant crossfade, not a fresh load. */}
        {SLIDES.map((s, i) => (
          <div
            key={s.category}
            className={cn(
              "absolute inset-0 transition-opacity duration-500 ease-out",
              i === index ? "opacity-100" : "opacity-0"
            )}
            aria-hidden={i !== index}
          >
            <Image
              src={unsplash(s.image, 1200)}
              alt=""
              fill
              loading="eager"
              fetchPriority={i === 0 ? "high" : "auto"}
              sizes="(min-width: 1024px) 560px, 100vw"
              className={cn(
                "object-cover transition-transform duration-[1600ms] ease-out",
                i === index ? "scale-105" : "scale-100"
              )}
            />
          </div>
        ))}
        <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/20 to-black/30" aria-hidden />

        {/* Progress + controls */}
        <div className="absolute inset-x-5 top-5 flex items-center gap-3">
          <div className="flex flex-1 gap-1.5">
            {SLIDES.map((s, i) => (
              <button
                key={s.category}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show ${s.category}`}
                aria-current={i === index}
                className="group relative h-6 flex-1"
              >
                <span className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 overflow-hidden rounded-full bg-white/25">
                  <span
                    key={i === index ? `active-${index}` : "idle"}
                    className={cn(
                      "absolute inset-y-0 left-0 rounded-full bg-white",
                      i < index && "w-full",
                      i > index && "w-0",
                      i === index && (paused ? "w-full" : "animate-[hero-progress_linear_forwards]")
                    )}
                    style={i === index && !paused ? { animationDuration: `${SLIDE_MS}ms` } : undefined}
                  />
                </span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setUserPaused(!userChoicePaused)}
            aria-label={userChoicePaused ? "Play banner" : "Pause banner"}
            className="grid size-8 shrink-0 place-items-center rounded-full bg-white/15 text-white backdrop-blur-md transition hover:bg-white/25"
          >
            {userChoicePaused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
          </button>
        </div>

        {/* Caption */}
        <div className="absolute inset-x-0 bottom-0 p-6 text-white md:p-8" aria-live={paused ? "polite" : "off"}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            >
              <p className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-white/70">
                <span className="size-1.5 rounded-full bg-brand-gradient" aria-hidden />
                {slide.category}
              </p>
              <p className="mt-2 font-heading text-3xl font-semibold leading-[1.05] tracking-[-0.03em] md:text-[40px]">
                {slide.title}
              </p>
              <p className="mt-2 text-sm text-white/70">{slide.caption}</p>
            </motion.div>
          </AnimatePresence>

          <div className="mt-5 flex items-center justify-between gap-4 border-t border-white/15 pt-4">
            <p className="whitespace-nowrap text-sm text-white/70">
              From <span className="font-heading text-lg font-semibold text-white">{formatINR(slide.from)}</span>
            </p>
            <Link
              href={slide.href}
              aria-label={`Shop ${slide.category.toLowerCase()}`}
              className="group inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-4 text-sm font-medium text-ink transition hover:bg-white/90"
            >
              <span className="sm:hidden">Shop</span>
              <span className="hidden sm:inline">Shop {slide.category.toLowerCase()}</span>
              <ArrowUpRight className="size-4 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
