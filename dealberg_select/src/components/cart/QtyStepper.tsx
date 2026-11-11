"use client";

import { Minus, Plus } from "lucide-react";
import { useState } from "react";

import { MAX_QTY } from "@/lib/pricing";
import { cn } from "@/lib/utils";

export function QtyStepper({
  value,
  min,
  max = MAX_QTY,
  onChange,
  label,
  className,
}: {
  value: number;
  min: number;
  max?: number;
  onChange: (qty: number) => void;
  /** Accessible name, e.g. "Quantity for Classic Tee". */
  label: string;
  className?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.floor(Number.isFinite(n) ? n : min)));

  const commit = () => {
    if (draft === null) return;
    onChange(clamp(Number(draft)));
    setDraft(null);
  };

  return (
    <div className={cn("flex h-10 w-fit items-center rounded-full border border-line", className)}>
      <button
        type="button"
        aria-label={`Decrease ${label}`}
        disabled={value <= min}
        onClick={() => {
          setDraft(null);
          onChange(clamp(value - 1));
        }}
        className="grid size-10 place-items-center rounded-full text-ink transition hover:bg-surface disabled:text-ink/25 disabled:hover:bg-transparent"
      >
        <Minus className="size-3.5" />
      </button>
      <input
        inputMode="numeric"
        aria-label={label}
        value={draft ?? String(value)}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && commit()}
        className="h-full w-14 bg-transparent text-center font-heading text-sm font-semibold text-ink outline-none"
      />
      <button
        type="button"
        aria-label={`Increase ${label}`}
        disabled={value >= max}
        onClick={() => {
          setDraft(null);
          onChange(clamp(value + 1));
        }}
        className="grid size-10 place-items-center rounded-full text-ink transition hover:bg-surface disabled:text-ink/25"
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}
