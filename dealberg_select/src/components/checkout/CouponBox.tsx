"use client";

import { Tag, X } from "lucide-react";
import { useState } from "react";

import { FieldError, fieldClass, labelClass } from "@/components/ui/form-styles";
import { errorMessage } from "@/lib/api";
import { formatINR } from "@/lib/format";

type Props = {
  applied: { code: string; name: string; max: number | null } | null;
  /** How much the coupon takes off the total, delivery included. */
  saved: number;
  /** Throws with a message to show if the code can't be used. */
  onApply: (code: string) => Promise<void>;
  onRemove: () => void;
};

export function CouponBox({ applied, saved, onApply, onRemove }: Props) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  async function apply() {
    if (!code.trim()) return setError("Enter a coupon code");
    setChecking(true);
    setError(null);
    try {
      await onApply(code.trim().toUpperCase());
      setCode("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setChecking(false);
    }
  }

  if (applied) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-success/30 bg-success/5 p-5" role="status">
        <Tag className="size-4 shrink-0 text-success" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">
            {applied.code} · {applied.name}
          </p>
          {saved > 0 && <p className="text-xs font-medium text-success">You save {formatINR(saved)} more</p>}
          <p className="text-xs text-ink/70">You can use it once{applied.max !== null && `, for up to ${formatINR(applied.max)} off`}.</p>
        </div>
        <button type="button" onClick={onRemove} aria-label={`Remove coupon ${applied.code}`} className="grid size-8 place-items-center rounded-full text-ink/70 transition hover:bg-surface hover:text-ink">
          <X className="size-4" />
        </button>
      </div>
    );
  }

  return (
    // Not a <form>: this sits inside the checkout form, and forms can't be nested.
    <div className="rounded-2xl border border-line p-5">
      <label htmlFor="coupon-code" className={labelClass}>
        Coupon code
      </label>
      <div className="flex gap-2">
        <input
          id="coupon-code"
          value={code}
          onChange={(e) => {
            setCode(e.target.value.toUpperCase());
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault(); // Enter here means "apply", not "place order"
            void apply();
          }}
          maxLength={20}
          autoComplete="off"
          aria-invalid={!!error || undefined}
          aria-describedby={error ? "coupon-error" : undefined}
          className={fieldClass}
        />
        <button
          type="button"
          onClick={() => void apply()}
          disabled={checking}
          className="h-11 shrink-0 rounded-lg border border-line px-5 text-sm font-semibold text-ink transition hover:bg-surface disabled:opacity-60"
        >
          {checking ? "Checking…" : "Apply"}
        </button>
      </div>
      <FieldError id="coupon-error">{error}</FieldError>
    </div>
  );
}
