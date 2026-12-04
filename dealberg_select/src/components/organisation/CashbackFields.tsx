"use client";

import { fieldClass, labelClass } from "@/components/ui/form-styles";

export type Cashback = { percent: number; max: number | null };
export type CashbackDraft = { on: boolean; percent: string; max: string };

export const cashbackToDraft = (c: Cashback | null): CashbackDraft => ({ on: c !== null, percent: c ? String(c.percent) : "2", max: c?.max ? String(c.max) : "" });

/** Keeps digits and one decimal point. */
export const decimalOnly = (v: string) => v.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");

export function cashbackFromDraft(d: CashbackDraft): { cashback: Cashback | null } | { error: string } {
  if (!d.on) return { cashback: null };
  const percent = Number(d.percent);
  const max = d.max === "" ? null : Number(d.max);
  if (!(percent > 0 && percent < 100)) return { error: "Enter a cashback between 0 and 100%" };
  if (max !== null && !(max >= 1)) return { error: "Enter a maximum of at least ₹1, or leave it empty" };
  return { cashback: { percent, max } };
}

export function CashbackFields({ id, label, hint, draft, onChange }: { id: string; label: string; hint: string; draft: CashbackDraft; onChange: (d: CashbackDraft) => void }) {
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
            <label htmlFor={`${id}-percent`} className={labelClass}>
              Cashback (%)
            </label>
            <input id={`${id}-percent`} inputMode="decimal" value={draft.percent} onChange={(e) => onChange({ ...draft, percent: decimalOnly(e.target.value) })} className={fieldClass} />
          </div>
          <div>
            <label htmlFor={`${id}-max`} className={labelClass}>
              Maximum per order (₹) <span className="font-normal text-ink/70">(optional)</span>
            </label>
            <input id={`${id}-max`} inputMode="decimal" value={draft.max} onChange={(e) => onChange({ ...draft, max: decimalOnly(e.target.value) })} className={fieldClass} />
          </div>
        </div>
      )}
    </div>
  );
}
