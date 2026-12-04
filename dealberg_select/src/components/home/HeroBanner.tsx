"use client";

// Home hero carousel: designed banner artwork (src/data/hero-banners.ts), shown as-is.
//
// The banners carry their own headline text, so nothing is drawn on top of them: no caption, no
// gradient. The progress bar and pause button sit below the image instead of over it.
//
// Behaviour kept from the previous carousel:
//   - advances every SLIDE_MS; pauses while hovered or keyboard-focused
//   - visitors who prefer reduced motion start paused (they can still press play)
//   - every image stays mounted, so changing slide is an instant crossfade, not a fresh download

import { Pause, Play } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";

import type { HeroBannerSlide } from "@/data/hero-banners";
import { cn } from "@/lib/utils";

/** How long each banner stays up. */
export const SLIDE_MS = 6000;

/** Shape of the banner frame: most artwork is 1186 × 1327. */
const FRAME_RATIO = 1186 / 1327;

const REDUCED = "(prefers-reduced-motion: reduce)";
const prefersReduced = () => window.matchMedia(REDUCED).matches;
function watchMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function HeroBanner({ slides }: { slides: HeroBannerSlide[] }) {
  const reduceMotion = useSyncExternalStore(watchMotion, prefersReduced, () => false); // false on the server, so both sides match
  const [index, setIndex] = useState(0);
  const [userPaused, setUserPaused] = useState<boolean | null>(null);
  const [hovering, setHovering] = useState(false);
  const [keyboardFocus, setKeyboardFocus] = useState(false);

  // The visitor's explicit choice, plus a temporary hold while the pointer or keyboard focus is on the banner.
  const userChoicePaused = userPaused ?? reduceMotion;
  const paused = userChoicePaused || hovering || keyboardFocus;

  useEffect(() => {
    if (paused || slides.length < 2) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % slides.length), SLIDE_MS);
    return () => window.clearInterval(id);
  }, [paused, slides.length]);

  if (!slides.length) return null;
  const current = slides[index];

  return (
    <div
      className="relative mx-auto w-full max-w-[480px]"
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onFocus={(e) => e.target.matches(":focus-visible") && setKeyboardFocus(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setKeyboardFocus(false)}
    >
      <section aria-roledescription="carousel" aria-label="DealBerg Select highlights">
        <div
          className="relative overflow-hidden rounded-2xl bg-[#0b2a6b]"
          style={{ aspectRatio: FRAME_RATIO }}
        >
          {slides.map((s, i) => {
            const active = i === index;
            // Artwork with a different shape (banner 4 is square) is shown whole, over a blurred
            // copy of itself, instead of being cropped. Artwork that matches the frame just fills it.
            const fits = Math.abs(s.image.width / s.image.height - FRAME_RATIO) < 0.02;
            return (
              <Link
                key={s.id}
                href={s.href}
                aria-label={s.alt}
                aria-hidden={!active}
                tabIndex={active ? 0 : -1}
                aria-roledescription="slide"
                className={cn(
                  "absolute inset-0 rounded-2xl outline-none transition-opacity duration-700 ease-out focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-white/80",
                  active ? "z-10 opacity-100" : "pointer-events-none opacity-0",
                )}
              >
                {!fits && (
                  <Image src={s.image} alt="" aria-hidden fill loading="eager" sizes="80px" className="scale-110 object-cover blur-2xl" />
                )}
                <Image
                  src={s.image}
                  alt=""
                  fill
                  // The first banner is the largest thing on the page: fetch it first. The rest load
                  // eagerly but at low priority, so they're ready to crossfade without delaying it.
                  // (Next 16 deprecated `priority`; its docs recommend loading/fetchPriority instead.)
                  loading="eager"
                  fetchPriority={i === 0 ? "high" : "low"}
                  sizes="(min-width: 1024px) 480px, (min-width: 640px) 480px, 100vw"
                  className={cn(fits ? "object-cover" : "object-contain")}
                />
              </Link>
            );
          })}
        </div>

        {/* Progress + controls, below the artwork so nothing covers it */}
        <div className="mt-4 flex items-center gap-3">
          <div className="flex flex-1 gap-1.5" role="group" aria-label="Choose a banner">
            {slides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show ${s.label} (${i + 1} of ${slides.length})`}
                aria-current={i === index}
                className="group relative h-6 flex-1"
              >
                <span className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 overflow-hidden rounded-full bg-ink/15 transition group-hover:bg-ink/25">
                  <span
                    key={i === index ? `active-${index}` : "idle"}
                    className={cn(
                      "absolute inset-y-0 left-0 rounded-full bg-ink",
                      i < index && "w-full",
                      i > index && "w-0",
                      i === index && (paused ? "w-full" : "animate-[hero-progress_linear_forwards]"),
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
            aria-label={userChoicePaused ? "Play banners" : "Pause banners"}
            className="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-white text-ink transition hover:bg-surface-2"
          >
            {userChoicePaused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
          </button>
        </div>

        {/* Announce the new banner to screen readers only when the visitor is in control (paused). */}
        <p className="sr-only" aria-live={paused ? "polite" : "off"}>
          Banner {index + 1} of {slides.length}: {current.alt}
        </p>
      </section>
    </div>
  );
}
