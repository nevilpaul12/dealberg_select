"use client";

// The overall purchase limit on /organisation/settings. Saves with PATCH /api/organizations/:id.

import { useState } from "react";

import { fromDraft, type Limit, LimitFields, toDraft } from "@/components/organisation/LimitFields";
import { FieldError, primaryButtonClass } from "@/components/ui/form-styles";
import { api, errorMessage } from "@/lib/api";
import { showToast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export function PurchaseLimitForm({ orgId, initial }: { orgId: string; initial: Limit | null }) {
  const [draft, setDraft] = useState(() => toDraft(initial));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const result = fromDraft(draft);
    if ("error" in result) return setError(result.error);
    setSaving(true);
    try {
      await api(`/api/organizations/${orgId}`, { method: "PATCH", body: { purchaseLimit: result.limit } });
      showToast(result.limit ? "Purchase limit saved" : "Purchase limit is off", "info");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} noValidate className="mt-6 rounded-2xl border border-line p-5 md:p-6 lg:mr-[364px]" aria-labelledby="limit-title">
      <h2 id="limit-title" className="font-heading text-lg font-semibold tracking-tight text-ink">
        Overall purchase limit
      </h2>
      <p className="mb-5 mt-1 text-sm text-ink/70">Across all of your company&apos;s catalogs. Each catalog can also have its own limit.</p>
      <LimitFields
        id="org-limit"
        label="Limit how many items one person can buy with your company's offers"
        hint="When this is off, nothing limits how much your company can be billed, unless a catalog has its own limit."
        draft={draft}
        onChange={(d) => {
          setDraft(d);
          setError(null);
        }}
      />
      <FieldError id="org-limit-error">{error}</FieldError>
      <button type="submit" disabled={saving} className={cn(primaryButtonClass, "mt-5 sm:w-auto")}>
        {saving ? "Saving…" : "Save limit"}
      </button>
    </form>
  );
}
