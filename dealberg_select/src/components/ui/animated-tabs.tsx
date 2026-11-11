"use client";

import { motion } from "framer-motion";
import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";

export type TabItem<T extends string> = { value: T; label: string; count?: number; icon?: React.ComponentType<{ className?: string }> };

/** Pill tabs with a sliding active indicator (shared layout animation). */
export function AnimatedTabs<T extends string>({
  tabs,
  value,
  onChange,
  id,
  className,
}: {
  tabs: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Unique per tab group — used for the indicator animation and ARIA ids. */
  id: string;
  className?: string;
}) {
  const listRef = useRef<HTMLDivElement>(null);

  // On narrow screens the list scrolls sideways: keep the active tab visible without moving the page.
  useEffect(() => {
    const list = listRef.current;
    const active = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!list || !active) return;
    const left = active.offsetLeft - list.offsetLeft;
    const right = left + active.offsetWidth;
    if (left < list.scrollLeft) list.scrollTo({ left: left - 8, behavior: "smooth" });
    else if (right > list.scrollLeft + list.clientWidth) list.scrollTo({ left: right - list.clientWidth + 8, behavior: "smooth" });
  }, [value]);

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-orientation="horizontal"
      className={cn("no-scrollbar inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-surface p-1", className)}
      onKeyDown={(e) => {
        const i = tabs.findIndex((t) => t.value === value);
        if (e.key === "ArrowRight") onChange(tabs[(i + 1) % tabs.length]!.value);
        if (e.key === "ArrowLeft") onChange(tabs[(i - 1 + tabs.length) % tabs.length]!.value);
      }}
    >
      {tabs.map(({ value: v, label, count, icon: Icon }) => {
        const active = v === value;
        return (
          <button
            key={v}
            type="button"
            role="tab"
            id={`${id}-tab-${v}`}
            aria-selected={active}
            aria-controls={`${id}-panel-${v}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(v)}
            className={cn(
              "relative flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors",
              active ? "text-ink" : "text-ink/55 hover:text-ink"
            )}
          >
            {active && (
              <motion.span
                layoutId={`${id}-indicator`}
                className="absolute inset-0 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.08),0_0_0_1px_rgba(0,0,0,0.04)]"
                transition={{ type: "spring", bounce: 0.18, duration: 0.5 }}
              />
            )}
            {Icon && <Icon className="relative size-4" />}
            <span className="relative">{label}</span>
            {count !== undefined && count > 0 && (
              <span
                className={cn(
                  "relative grid min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-semibold leading-5",
                  active ? "bg-ink text-white" : "bg-ink/8 text-ink/60"
                )}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
