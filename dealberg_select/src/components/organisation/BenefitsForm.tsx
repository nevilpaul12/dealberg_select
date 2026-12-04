"use client";

// Cashback and bring-your-own-device rules on /organisation/settings.
// Both save with PATCH /api/organizations/:id. Orders keep the rule that was in force when placed.

import { useState } from "react";

import { type Cashback, CashbackFields, cashbackFromDraft, cashbackToDraft, decimalOnly } from "@/components/organisation/CashbackFields";
import { FieldError, fieldClass, labelClass, primaryButtonClass } from "@/components/ui/form-styles";
import { api, errorMessage } from "@/lib/api";
import { showToast } from "@/lib/toast";
import { cn } from "@/lib/utils";

type ByodMode = "OFF" | "FULL" | "MAX_AMOUNT" | "PERCENT";

const BYOD: { value: ByodMode; label: string }[] = [
  { value: "OFF", label: "Off" },
  { value: "FULL", label: "Full reimbursement" },
  { value: "MAX_AMOUNT", label: "Up to an amount" },
  { value: "PERCENT", label: "A percentage" },
];

export function BenefitsForm({ orgId, cashback, byod }: { orgId: string; cashback: Cashback | null; byod: { mode: ByodMode; value: number | null } }) {
  const [draft, setDraft] = useState(() => cashbackToDraft(cashback));
  const [mode, setMode] = useState<ByodMode>(byod.mode);
  const [value, setValue] = useState(byod.value === null ? "" : String(byod.value));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const needsValue = mode === "MAX_AMOUNT" || mode === "PERCENT";

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const parsed = cashbackFromDraft(draft);
    if ("error" in parsed) return setError(parsed.error);
    const n = Number(value);
    if (mode === "MAX_AMOUNT" && !(n >= 1)) return setError("Enter the most you reimburse, at least ₹1");
    if (mode === "PERCENT" && !(n > 0 && n < 100)) return setError("Enter a reimbursement between 0 and 100%");
    setError(null);
    setSaving(true);
    try {
      await api(`/api/organizations/${orgId}`, { method: "PATCH", body: { cashback: parsed.cashback, byod: needsValue ? { mode, value: n } : { mode } } });
      showToast("Benefits saved", "info");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} noValidate className="mt-6 space-y-8 rounded-2xl border border-line p-5 md:p-6 lg:mr-[364px]">
      <section aria-labelledby="cashback-title">
        <h2 id="cashback-title" className="font-heading text-lg font-semibold tracking-tight text-ink">
          Cashback
        </h2>
        <p className="mb-5 mt-1 text-sm text-ink/70">Goes to your people&apos;s wallets after delivery and payment, then appears on your company&apos;s bill.</p>
        <CashbackFields
          id="org-cashback"
          label="Give cashback on your people's orders"
          hint="Doesn't apply to DealBerg's own offers or price challenges. A catalog can have its own cashback instead."
          draft={draft}
          onChange={setDraft}
        />
      </section>

      <section aria-labelledby="byod-title">
        <h2 id="byod-title" className="font-heading text-lg font-semibold tracking-tight text-ink">
          Bring your own device
        </h2>
        <p className="mb-5 mt-1 text-sm text-ink/70">Your people pay the full member price, and you reimburse them after approving the claim.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="byod-mode" className={labelClass}>
              Reimbursement
            </label>
            <select id="byod-mode" value={mode} onChange={(e) => setMode(e.target.value as ByodMode)} className={fieldClass}>
              {BYOD.map((b) => (
                <option key={b.value} value={b.value}>
                  {b.label}
                </option>
              ))}
            </select>
          </div>
          {needsValue && (
            <div>
              <label htmlFor="byod-value" className={labelClass}>
                {mode === "PERCENT" ? "Percentage (%)" : "Most per order (₹)"}
              </label>
              <input id="byod-value" inputMode="decimal" value={value} onChange={(e) => setValue(decimalOnly(e.target.value))} className={fieldClass} />
            </div>
          )}
        </div>
      </section>

      <div>
        <FieldError id="benefits-error">{error}</FieldError>
        <button type="submit" disabled={saving} className={cn(primaryButtonClass, "mt-2 sm:w-auto")}>
          {saving ? "Saving…" : "Save benefits"}
        </button>
      </div>
    </form>
  );
}
