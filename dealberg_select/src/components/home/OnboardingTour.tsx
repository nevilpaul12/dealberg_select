"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, BadgeCheck, CheckCircle2, Link2, Loader2, MousePointerClick, ScanSearch, Sparkles, Timer } from "lucide-react";
import { useEffect, useState } from "react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { TOUR_SEEN_KEY, closeTour, openTour, useTour } from "@/lib/tour";
import { cn } from "@/lib/utils";

const SLIDES = [
  {
    eyebrow: "Did you know?",
    title: "You can challenge any price on DealBerg.",
    text: "Found a product cheaper somewhere else? Just paste the link. We compare it fairly — specs and delivery cost included.",
    Visual: ChallengeVisual,
  },
  {
    eyebrow: "Fast, and it works",
    title: "Answers within 2 hours. 50+ prices beaten this month.",
    text: "Our pricing team approves every challenge within 2 hours. This month alone, DealBerg accepted challenged prices on 50+ products.",
    Visual: SpeedVisual,
  },
  {
    eyebrow: "How it works",
    title: "Pick a product. Check the price. Then decide.",
    text: "Happy with the price? Proceed to order. Not quite? Challenge the price and we'll come back with a better one.",
    Visual: FlowVisual,
  },
] as const;

const markSeen = () => {
  try {
    localStorage.setItem(TOUR_SEEN_KEY, "1");
  } catch {}
};

export function OnboardingTour() {
  const { open } = useTour();

  // First visit to the home page: open the tour once the splash screen has cleared.
  useEffect(() => {
    let seen = false;
    try {
      seen = localStorage.getItem(TOUR_SEEN_KEY) === "1";
    } catch {}
    if (seen) return;
    const splashShowing = document.documentElement.dataset.splash !== "seen";
    const id = window.setTimeout(openTour, splashShowing ? 2500 : 800);
    return () => window.clearTimeout(id);
  }, []);

  const finish = () => {
    markSeen();
    closeTour();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && finish()}>
      <DialogContent className="max-w-[460px] overflow-hidden p-0 md:p-0" closeClassName="z-10">
        {open && <Tour onFinish={finish} />}
      </DialogContent>
    </Dialog>
  );
}

function Tour({ onFinish }: { onFinish: () => void }) {
  const [[index, direction], setState] = useState<[number, number]>([0, 1]);
  const slide = SLIDES[index]!;
  const last = index === SLIDES.length - 1;

  const go = (next: number) => {
    if (next < 0 || next >= SLIDES.length) return;
    setState([next, next > index ? 1 : -1]);
  };

  const yes = () => {
    if (!last) return go(index + 1);
    onFinish();
    document.getElementById("electronics")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(index + 1);
        if (e.key === "ArrowLeft") go(index - 1);
      }}
    >
      {/* Visual */}
      <div className="relative h-60 overflow-hidden bg-ink">
        <div className="bg-dot-grid-dark pointer-events-none absolute inset-0" aria-hidden />
        <div
          className="pointer-events-none absolute -bottom-24 left-1/2 h-48 w-[420px] -translate-x-1/2 rounded-full opacity-40 blur-3xl"
          style={{ background: "conic-gradient(from 180deg, #e11d48, #f97316, #eab308, #16a34a, #2563eb, #7c3aed, #e11d48)" }}
          aria-hidden
        />
        <AnimatePresence initial={false} custom={direction} mode="popLayout">
          <motion.div
            key={index}
            custom={direction}
            initial={{ opacity: 0, x: direction * 60 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction * -60 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 grid place-items-center px-8"
            aria-hidden
          >
            <slide.Visual />
          </motion.div>
        </AnimatePresence>
        <span className="absolute left-5 top-5 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[11px] text-white/70 backdrop-blur">
          {index + 1} / {SLIDES.length}
        </span>
      </div>

      {/* Copy */}
      <div className="px-6 pb-6 pt-6 md:px-8 md:pb-8">
        <AnimatePresence initial={false} mode="wait">
          <motion.div
            key={index}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            aria-live="polite"
          >
            <p className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-ink/45">
              <span className="size-1.5 rounded-full bg-brand-gradient" aria-hidden />
              {slide.eyebrow}
            </p>
            <DialogTitle className="mt-3 text-2xl font-semibold leading-tight tracking-[-0.025em]">{slide.title}</DialogTitle>
            <DialogDescription className="mt-3 text-[15px]">{slide.text}</DialogDescription>
          </motion.div>
        </AnimatePresence>

        <div className="mt-6 flex justify-center gap-1.5" role="tablist" aria-label="Tour slides">
          {SLIDES.map((s, i) => (
            <button
              key={s.eyebrow}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Slide ${i + 1}: ${s.eyebrow}`}
              onClick={() => go(i)}
              className={cn("h-1.5 rounded-full transition-all duration-300", i === index ? "w-6 bg-ink" : "w-1.5 bg-ink/15 hover:bg-ink/30")}
            />
          ))}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onFinish}
            className="h-12 rounded-full border border-line text-sm font-medium text-ink/70 transition hover:border-ink/20 hover:bg-surface hover:text-ink"
          >
            Skip tour
          </button>
          <button
            type="button"
            onClick={yes}
            className="group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ink text-sm font-medium text-white transition hover:bg-brand-deep"
          >
            Yes, I&apos;m in <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

const card = "rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur-md";

function ChallengeVisual() {
  return (
    <div className="w-full max-w-[300px] space-y-3">
      <div className={cn(card, "flex items-center gap-2 px-3.5 py-3 text-xs text-white/70")}>
        <Link2 className="size-4 shrink-0" />
        <span className="truncate">marketplace.in/wireless-headphones…</span>
      </div>
      <div className="flex items-center gap-3">
        <div className={cn(card, "flex-1 px-3.5 py-3")}>
          <p className="text-[10px] text-white/50">Their price</p>
          <p className="text-lg font-semibold text-white/50 line-through decoration-[#e11d48]">₹3,899</p>
        </div>
        <motion.span
          animate={{ scale: [1, 1.12, 1] }}
          transition={{ duration: 1.6, repeat: Infinity }}
          className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-ink"
        >
          <ScanSearch className="size-5" />
        </motion.span>
        <div className="flex-1 rounded-2xl bg-white px-3.5 py-3">
          <p className="text-[10px] text-ink/50">DealBerg</p>
          <p className="text-lg font-semibold text-ink">₹3,349</p>
        </div>
      </div>
      <div className={cn(card, "flex items-center gap-2 px-3.5 py-2.5 text-xs text-white/75")}>
        <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" /> Matching specs & delivery cost…
      </div>
    </div>
  );
}

function SpeedVisual() {
  return (
    <div className="flex items-center gap-5">
      <div className="relative grid size-32 place-items-center">
        <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx="50" cy="50" r="44" fill="none" stroke="rgb(255 255 255 / 0.1)" strokeWidth="6" />
          <motion.circle
            cx="50"
            cy="50"
            r="44"
            fill="none"
            stroke="url(#tour-grad)"
            strokeWidth="6"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 0.82 }}
            transition={{ duration: 1.2, ease: "easeOut" }}
          />
          <defs>
            <linearGradient id="tour-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f97316" />
              <stop offset="50%" stopColor="#16a34a" />
              <stop offset="100%" stopColor="#7c3aed" />
            </linearGradient>
          </defs>
        </svg>
        <div className="text-center text-white">
          <Timer className="mx-auto size-4 text-white/50" />
          <p className="mt-1 text-3xl font-semibold tracking-tight">2h</p>
          <p className="text-[10px] text-white/50">max reply</p>
        </div>
      </div>
      <div className="space-y-2.5">
        <div className={cn(card, "px-4 py-3 text-white")}>
          <p className="text-3xl font-semibold tracking-tight">50+</p>
          <p className="text-[11px] text-white/55">products re-priced this month</p>
        </div>
        <div className={cn(card, "flex items-center gap-2 px-3.5 py-2.5 text-xs text-white/80")}>
          <BadgeCheck className="size-4 text-[#4ade80]" /> Approved in 1h 12m
        </div>
      </div>
    </div>
  );
}

function FlowVisual() {
  return (
    <div className="flex w-full max-w-[380px] items-center gap-2">
      {[
        { icon: MousePointerClick, label: "Pick" },
        { icon: ScanSearch, label: "Check" },
      ].map(({ icon: Icon, label }) => (
        <div key={label} className="flex items-center gap-2">
          <div className={cn(card, "grid w-16 place-items-center gap-1.5 py-4 text-white")}>
            <Icon className="size-5" />
            <span className="text-[11px] text-white/70">{label}</span>
          </div>
          <ArrowRight className="size-3.5 shrink-0 text-white/30" />
        </div>
      ))}
      <div className="flex flex-1 flex-col gap-2">
        <div className="flex items-center gap-2 whitespace-nowrap rounded-xl bg-white px-3 py-2.5 text-xs font-medium text-ink">
          <CheckCircle2 className="size-4 text-success" /> Yes → Order
        </div>
        <div className={cn(card, "flex items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2.5 text-xs font-medium text-white")}>
          <Sparkles className="size-4" /> No → Challenge
        </div>
      </div>
    </div>
  );
}
