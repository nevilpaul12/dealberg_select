"use client";

// Approve, reject or mark BYOD claims as paid. The server re-checks every rule (PATCH /api/reimbursements/:id).

import { Receipt } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FieldError, fieldClass, labelClass, primaryButtonClass } from "@/components/ui/form-styles";
import { StatusBadge } from "@/components/ui/status-badge";
import { api, type ApiReimbursementStatus, errorMessage, type PageMeta } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { showToast } from "@/lib/toast";
import { cn } from "@/lib/utils";

type Row = {
  id: string;
  employee: string;
  email: string;
  own: boolean;
  orderNumber: string;
  items: string;
  paid: number;
  amount: number;
  status: ApiReimbursementStatus;
  note: string | null;
  reference: string | null;
};

const STATUS: Record<ApiReimbursementStatus, { label: string; tone: "pending" | "success" | "info" | "muted" }> = {
  REQUESTED: { label: "Waiting for you", tone: "pending" },
  APPROVED: { label: "Approved, to be paid", tone: "info" },
  REJECTED: { label: "Rejected", tone: "muted" },
  PAID: { label: "Paid", tone: "success" },
  CANCELLED: { label: "Order returned", tone: "muted" },
  RECOVERY_DUE: { label: "Returned after payment: get the money back", tone: "pending" },
};

type Decision = "APPROVED" | "REJECTED" | "PAID";

export function ReimbursementsView({ rows, meta }: { rows: Row[]; meta: PageMeta }) {
  const router = useRouter();
  const [deciding, setDeciding] = useState<{ row: Row; to: Decision } | null>(null);

  return (
    <div>
      <h2 className="font-heading text-3xl font-extrabold leading-tight text-ink [font-stretch:118%]">Reimbursements</h2>
      <p className="mt-1 text-sm text-ink/70">Claims for devices your people bought themselves. You pay them through your own payroll.</p>

      <div className="mt-8 overflow-hidden rounded-2xl border border-line">
        {rows.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Receipt className="mx-auto size-8 text-ink/70" />
            <p className="mt-3 font-medium text-ink">No claims yet</p>
            <p className="mt-1 text-sm text-ink/70">A claim appears once a bring-your-own-device order is delivered and paid.</p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-col gap-4 px-5 py-4 md:flex-row md:items-center">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-ink">{r.employee}</p>
                    <StatusBadge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</StatusBadge>
                  </div>
                  <p className="truncate text-xs text-ink/70">
                    {r.email} · {r.orderNumber} · {r.items}
                  </p>
                  {(r.note || r.reference) && <p className="mt-1 text-xs text-ink/70">{[r.note, r.reference && `Reference: ${r.reference}`].filter(Boolean).join(" · ")}</p>}
                </div>
                <div className="md:text-right">
                  <p className="font-heading text-lg font-semibold text-ink">{formatINR(r.amount)}</p>
                  <p className="text-xs text-ink/70">of {formatINR(r.paid)} paid</p>
                </div>
                {r.own && (r.status === "REQUESTED" || r.status === "APPROVED") ? (
                  <p className="text-xs text-ink/70">Your own claim: another admin decides</p>
                ) : (
                  <div className="flex gap-2">
                    {r.status === "REQUESTED" && <Action onClick={() => setDeciding({ row: r, to: "APPROVED" })}>Approve</Action>}
                    {r.status === "APPROVED" && <Action onClick={() => setDeciding({ row: r, to: "PAID" })}>Mark as paid</Action>}
                    {(r.status === "REQUESTED" || r.status === "APPROVED") && (
                      <Action quiet onClick={() => setDeciding({ row: r, to: "REJECTED" })}>
                        Reject
                      </Action>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {meta.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-ink/70">
          <p>
            Page {meta.page} of {meta.totalPages}
          </p>
          <div className="flex gap-4 font-medium text-ink">
            {meta.page > 1 && <Link href={`?page=${meta.page - 1}`}>Previous</Link>}
            {meta.page < meta.totalPages && <Link href={`?page=${meta.page + 1}`}>Next</Link>}
          </div>
        </div>
      )}

      <Dialog open={deciding !== null} onOpenChange={(o) => !o && setDeciding(null)}>
        <DialogContent>
          {deciding && (
            <DecideForm
              key={`${deciding.row.id}:${deciding.to}`}
              row={deciding.row}
              to={deciding.to}
              onDone={(message) => {
                setDeciding(null);
                showToast(message, "info");
                router.refresh();
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Action({ onClick, quiet, children }: { onClick: () => void; quiet?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("h-9 rounded-lg px-4 text-sm font-medium transition", quiet ? "border border-line text-ink hover:bg-surface" : "bg-brand text-white hover:bg-brand-deep")}
    >
      {children}
    </button>
  );
}

const TEXT: Record<Decision, { title: string; button: string; done: string; field?: { key: "note" | "reference"; label: string } }> = {
  APPROVED: { title: "Approve claim", button: "Approve", done: "Claim approved" },
  REJECTED: { title: "Reject claim", button: "Reject", done: "Claim rejected", field: { key: "note", label: "Reason" } },
  PAID: { title: "Mark as paid", button: "Mark as paid", done: "Marked as paid", field: { key: "reference", label: "Payroll or payment reference" } },
};

function DecideForm({ row, to, onDone }: { row: Row; to: Decision; onDone: (message: string) => void }) {
  const t = TEXT[to];
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (t.field && !value.trim()) return setError(`${t.field.label} is required`);
    setSaving(true);
    try {
      await api(`/api/reimbursements/${row.id}`, { method: "PATCH", body: { status: to, ...(t.field && { [t.field.key]: value }) } });
      onDone(t.done);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <DialogTitle>{t.title}</DialogTitle>
      <DialogDescription>
        {formatINR(row.amount)} for {row.employee}, order {row.orderNumber}.
      </DialogDescription>
      {t.field && (
        <div className="mt-5">
          <label htmlFor="claim-value" className={labelClass}>
            {t.field.label}
          </label>
          <input id="claim-value" value={value} onChange={(e) => setValue(e.target.value)} maxLength={t.field.key === "note" ? 300 : 100} autoComplete="off" className={fieldClass} />
        </div>
      )}
      <FieldError id="claim-error">{error}</FieldError>
      <button type="submit" disabled={saving} className={cn(primaryButtonClass, "mt-6")}>
        {saving ? "Saving…" : t.button}
      </button>
    </form>
  );
}
