"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";

import { announcements } from "@/data/home";

const ROTATE_MS = 4500;

export function AnnouncementBar() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % announcements.length), ROTATE_MS);
    return () => window.clearInterval(id);
  }, [paused]);

  const go = (step: number) =>
    setIndex((i) => (i + step + announcements.length) % announcements.length);

  return (
    <div
      className="bg-navy text-white"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="flex h-8 items-center gap-2 px-2 sm:px-5 md:px-10 xl:px-16">
        <button
          type="button"
          onClick={() => go(-1)}
          aria-label="Previous announcement"
          className="grid size-7 shrink-0 place-items-center rounded-full transition hover:bg-white/10"
        >
          <ChevronLeft className="size-4" />
        </button>
        <div className="relative flex-1 overflow-hidden text-center" aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={index}
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -12, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="truncate text-xs text-white/80"
            >
              {announcements[index]}
            </motion.p>
          </AnimatePresence>
        </div>
        <button
          type="button"
          onClick={() => go(1)}
          aria-label="Next announcement"
          className="grid size-7 shrink-0 place-items-center rounded-full transition hover:bg-white/10"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
    </div>
  );
}
