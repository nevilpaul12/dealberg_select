"use client";

import { fieldClass, labelClass } from "@/components/ui/form-styles";

export type LimitPeriod = "MONTH" | "QUARTER" | "HALF_YEAR" | "YEAR";
export type Limit = { quantity: number; period: LimitPeriod };

/** What the inputs hold while typing. */
export type LimitDraft = { on: boolean; quantity: string; period: LimitPeriod };

export const PERIODS: { value: LimitPeriod; label: string }[] = [
  { value: "MONTH", label: "Every month" },
  { value: "QUARTER", label: "Every quarter" },
  { value: "HALF_YEAR", label: "Every half-year" },
  { value: "YEAR", label: "Every year" },
];

export const toDraft = (l: Limit | null): LimitDraft => ({ on: l !== null, quantity: l ? String(l.quantity) : "1", period: l?.period ?? "MONTH" });

/** Draft → what the API takes, or an error message. */
export function fromDraft(d: LimitDraft): { limit: Limit | null } | { error: string } {
  if (!d.on) return { limit: null };
  const quantity = Number(d.quantity);
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= 10_000 ? { limit: { quantity, period: d.period } } : { error: "Enter a whole number from 1 to 10,000" };
}

export function LimitFields({ id, label, hint, draft, onChange }: { id: string; label: string; hint: string; draft: LimitDraft; onChange: (d: LimitDraft) => void }) {
  return (
    <div>
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" checked={draft.on} onChange={(e) => onChange({ ...draft, on: e.target.checked })} className="mt-0.5 size-4 accent-brand" />
        <span>
          <span className="block text-sm font-medium text-ink">{label}</span>
          <span className="mt-0.5 block text-xs leading-relaxed text-ink/70">{hint}</span>
        </span>
      </label>
      {draft.on && (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`${id}-qty`} className={labelClass}>
              Maximum items per person
            </label>
            <input
              id={`${id}-qty`}
              inputMode="numeric"
              value={draft.quantity}
              onChange={(e) => onChange({ ...draft, quantity: e.target.value.replace(/\D/g, "") })}
              className={fieldClass}
            />
          </div>
          <div>
            <label htmlFor={`${id}-period`} className={labelClass}>
              Starts again
            </label>
            <select id={`${id}-period`} value={draft.period} onChange={(e) => onChange({ ...draft, period: e.target.value as LimitPeriod })} className={fieldClass}>
              {PERIODS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </div>
  );
}
