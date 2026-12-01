"use client";

import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";

export const OTP_LENGTH = 6;

/** Four single-digit boxes: auto-advance, backspace to previous, arrow keys, and paste/autofill of the whole code. */
export function OtpInput({
  digits,
  onChange,
  onComplete,
  invalid,
  disabled,
  describedBy,
}: {
  digits: string[];
  onChange: (digits: string[]) => void;
  onComplete: (code: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  describedBy?: string;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    refs.current[0]?.focus();
  }, []);

  const focus = (i: number) => refs.current[Math.max(0, Math.min(OTP_LENGTH - 1, i))]?.focus();

  const commit = (next: string[], focusIndex: number) => {
    onChange(next);
    if (next.every(Boolean)) onComplete(next.join(""));
    else focus(focusIndex);
  };

  const fillFrom = (start: number, text: string) => {
    const incoming = text.replace(/\D/g, "").slice(0, OTP_LENGTH - start).split("");
    if (incoming.length === 0) return;
    const next = [...digits];
    incoming.forEach((d, k) => (next[start + k] = d));
    commit(next, start + incoming.length);
  };

  return (
    <div className="flex gap-2 sm:gap-2.5" role="group" aria-label={`${OTP_LENGTH}-digit verification code`}>
      {digits.map((digit, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={digit}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          aria-label={`Digit ${i + 1}`}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            const value = e.target.value.replace(/\D/g, "");
            if (!value) {
              const next = [...digits];
              next[i] = "";
              onChange(next);
              return;
            }
            // One typed digit, or a whole code from autofill.
            if (value.length > 1) fillFrom(i, value);
            else {
              const next = [...digits];
              next[i] = value;
              commit(next, i + 1);
            }
          }}
          onPaste={(e) => {
            e.preventDefault();
            fillFrom(i, e.clipboardData.getData("text"));
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !digit && i > 0) {
              e.preventDefault();
              const next = [...digits];
              next[i - 1] = "";
              onChange(next);
              focus(i - 1);
            } else if (e.key === "ArrowLeft") {
              e.preventDefault();
              focus(i - 1);
            } else if (e.key === "ArrowRight") {
              e.preventDefault();
              focus(i + 1);
            }
          }}
          className={cn(
            "h-13 w-11 rounded-xl border bg-white text-center font-heading text-xl font-bold text-ink caret-brand outline-none transition sm:h-14 sm:w-12 sm:text-2xl",
            "focus:border-brand focus:ring-4 focus:ring-brand/10 disabled:bg-surface disabled:text-ink/50",
            invalid ? "border-sale focus:border-sale focus:ring-sale/10" : digit ? "border-ink/30" : "border-line"
          )}
        />
      ))}
    </div>
  );
}
