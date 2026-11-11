"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";

import { Logo } from "@/components/Logo";
import { SPLASH_KEY } from "@/lib/splash";

const SPLASH_MS = 1800;

// The inline script in layout.tsx marks <html data-splash="seen"> before paint on repeat visits,
// so CSS hides this overlay immediately and there is no flash.
export function SplashScreen() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    // Repeat visit: the overlay is already hidden by CSS, nothing to animate.
    if (document.documentElement.dataset.splash === "seen") return;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => {
      try {
        sessionStorage.setItem(SPLASH_KEY, "1");
      } catch {}
      setVisible(false);
    }, SPLASH_MS);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = "";
    };
  }, []);

  useEffect(() => {
    if (!visible) document.body.style.overflow = "";
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="splash"
          data-splash-overlay
          role="status"
          aria-label="Loading DealBerg Select"
          className="fixed inset-0 z-100 flex flex-col items-center justify-center overflow-hidden bg-white"
          exit={{ opacity: 0, transition: { duration: 0.45, ease: "easeOut" } }}
        >
          <motion.div
            className="relative"
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          >
            <Logo size="lg" />
          </motion.div>

          <motion.p
            className="relative mt-6 text-xs font-medium uppercase tracking-[0.28em] text-ink/55"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35, duration: 0.5 }}
          >
            Better prices, every day
          </motion.p>

          <div className="relative mt-8 h-[3px] w-40 overflow-hidden rounded-full bg-line" aria-hidden>
            <motion.span
              className="absolute inset-y-0 left-0 w-full origin-left bg-brand-gradient"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: SPLASH_MS / 1000, ease: "easeInOut" }}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
