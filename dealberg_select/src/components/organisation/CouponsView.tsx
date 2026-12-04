"use client";

// The interactive half of /organisation/coupons: create, edit, turn off and delete coupons.

import { Pencil, Plus, TicketPercent, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { decimalOnly } from "@/components/organisation/CashbackFields";
import { CatalogStatusBadge, type CatalogView } from "@/components/organisation/CatalogsView";
import { IconButton } from "@/components/organisation/EmployeesView";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FieldError, fieldClass, labelClass, primaryButtonClass } from "@/components/ui/form-styles";
import { api, errorMessage } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { showToast } from "@/lib/toast";
import { cn } from "@/lib/utils";

type Named = { id: string; name: string };

export type CouponRow = {
  id: string;
  name: string;
  code: string;
  discountPercent: number;
  maxDiscount: number | null;
  minTotal: number | null;
  /** null = every product. */
  catalogs: Named[] | null;
  startsOn: string; // "YYYY-MM-DD"
  expiresOn: string;
  isActive: boolean;
  status: CatalogView["status"];
};

export function CouponsView({ coupons, catalogs, today }: { coupons: CouponRow[]; catalogs: Named[]; today: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState<CouponRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<CouponRow | null>(null);

  const done = (message: string) => {
    setEditing(null);
    setDeleting(null);
    showToast(message, "info");
    router.refresh();
  };

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-heading text-3xl font-extrabold leading-tight text-ink [font-stretch:118%]">Coupons</h2>
          <p className="mt-1 text-sm text-ink/70">Codes your people enter at checkout. Your company pays for these discounts.</p>
        </div>
        <button
          type="button"
          onClick={() => setEditing("new")}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brand px-5 text-sm font-medium text-white transition hover:bg-brand-deep"
        >
          <Plus className="size-4" /> Create coupon
        </button>
      </div>

      <div className="mt-8 overflow-hidden rounded-2xl border border-line">
        {coupons.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <TicketPercent className="mx-auto size-8 text-ink/70" />
            <p className="mt-3 font-medium text-ink">No coupons yet</p>
            <p className="mt-1 text-sm text-ink/70">Create one and share its code with your people.</p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {coupons.map((c) => (
              <li key={c.id} className="flex items-center gap-4 px-4 py-4">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-surface-2 px-2 py-0.5 font-mono text-sm font-semibold text-ink">{c.code}</span>
                    <span className="truncate font-medium text-ink">{c.name}</span>
                  </p>
                  <p className="mt-1 text-xs text-ink/70">
                    {c.discountPercent}% off{c.maxDiscount !== null && `, up to ${formatINR(c.maxDiscount)}`} · once per person · {c.startsOn} to {c.expiresOn}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-ink/70">
                    {c.catalogs === null ? "All products" : c.catalogs.length ? `Only: ${c.catalogs.map((x) => x.name).join(", ")}` : "No catalogs left: it works on nothing"}
                    {c.minTotal !== null && ` · for orders from ${formatINR(c.minTotal)}`}
                  </p>
                </div>
                <CatalogStatusBadge status={c.status} />
                <IconButton label={`Edit ${c.code}`} onClick={() => setEditing(c)}>
                  <Pencil className="size-4" />
                </IconButton>
                <IconButton label={`Delete ${c.code}`} onClick={() => setDeleting(c)} danger>
                  <Trash2 className="size-4" />
                </IconButton>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-lg">
          <DialogTitle>{editing === "new" ? "Create coupon" : "Edit coupon"}</DialogTitle>
          <DialogDescription>{editing === "new" ? "Everyone in your company can use it once." : "Changes apply to new orders. Orders already placed keep their prices."}</DialogDescription>
          {editing !== null && <CouponForm key={editing === "new" ? "new" : editing.id} coupon={editing === "new" ? null : editing} catalogs={catalogs} today={today} onSaved={done} />}
        </DialogContent>
      </Dialog>

      <Dialog open={deleting !== null} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent>{deleting && <DeleteForm coupon={deleting} onClose={() => setDeleting(null)} onDone={done} />}</DialogContent>
      </Dialog>
    </div>
  );
}

function CouponForm({ coupon, catalogs, today, onSaved }: { coupon: CouponRow | null; catalogs: Named[]; today: string; onSaved: (message: string) => void }) {
  const [name, setName] = useState(coupon?.name ?? "");
  const [code, setCode] = useState(coupon?.code ?? "");
  const [percent, setPercent] = useState(coupon ? String(coupon.discountPercent) : "");
  const [max, setMax] = useState(coupon?.maxDiscount ? String(coupon.maxDiscount) : "");
  const [min, setMin] = useState(coupon?.minTotal ? String(coupon.minTotal) : "");
  const [limited, setLimited] = useState(coupon ? coupon.catalogs !== null : false);
  const [catalogIds, setCatalogIds] = useState(() => new Set(coupon?.catalogs?.map((c) => c.id)));
  const [startsOn, setStartsOn] = useState(coupon?.startsOn ?? today);
  const [expiresOn, setExpiresOn] = useState(coupon?.expiresOn ?? "");
  const [isActive, setIsActive] = useState(coupon?.isActive ?? true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const discountPercent = Number(percent);
    if (!name.trim()) return setError("Name is required");
    if (!coupon && !/^[A-Z0-9_-]{3,20}$/.test(code)) return setError("The code needs 3 to 20 letters, numbers, - or _");
    if (!(discountPercent > 0 && discountPercent < 100)) return setError("Enter a discount between 0 and 100%");
    const maxDiscount = max === "" ? null : Number(max);
    if (maxDiscount !== null && !(maxDiscount >= 1)) return setError("Enter a maximum of at least ₹1, or leave it empty");
    const minTotal = min === "" ? null : Number(min);
    if (minTotal !== null && !(minTotal >= 1)) return setError("Enter a minimum of at least ₹1, or leave it empty");
    if (limited && !catalogIds.size) return setError("Choose at least one catalog, or choose All products");
    if (!startsOn || !expiresOn) return setError("Choose a start date and an expiry date");
    if (expiresOn < startsOn) return setError("The expiry date can't be before the start date");

    const body = { name, discountPercent, maxDiscount, minTotal, catalogIds: limited ? [...catalogIds] : null, startsOn, expiresOn, isActive };
    setSaving(true);
    try {
      if (coupon) await api(`/api/coupons/${coupon.id}`, { method: "PATCH", body });
      else await api("/api/coupons", { method: "POST", body: { ...body, code } });
      onSaved(coupon ? "Coupon saved" : "Coupon created");
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  const toggleCatalog = (id: string) =>
    setCatalogIds((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <form onSubmit={submit} noValidate className="mt-6 space-y-5">
      <div>
        <label htmlFor="coupon-name" className={labelClass}>
          Name
        </label>
        <input id="coupon-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={150} autoComplete="off" placeholder="e.g. Diwali gift" className={fieldClass} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="coupon-code-field" className={labelClass}>
            Code
          </label>
          <input
            id="coupon-code-field"
            value={code}
            disabled={coupon !== null}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s/g, ""))}
            maxLength={20}
            autoComplete="off"
            placeholder="DIWALI10"
            className={cn(fieldClass, "font-mono")}
          />
          {coupon && <p className="mt-1.5 text-xs text-ink/70">The code can&apos;t be changed.</p>}
        </div>
        <div>
          <label htmlFor="coupon-percent" className={labelClass}>
            Discount (%)
          </label>
          <input id="coupon-percent" inputMode="decimal" value={percent} onChange={(e) => setPercent(decimalOnly(e.target.value))} className={fieldClass} />
        </div>
        <div>
          <label htmlFor="coupon-min" className={labelClass}>
            Minimum total (₹) <span className="font-normal text-ink/70">(optional)</span>
          </label>
          <input id="coupon-min" inputMode="decimal" value={min} onChange={(e) => setMin(decimalOnly(e.target.value))} className={fieldClass} />
          <p className="mt-1.5 text-xs text-ink/70">What the products must cost before the coupon, without delivery.</p>
        </div>
        <div>
          <label htmlFor="coupon-max" className={labelClass}>
            Maximum discount (₹) <span className="font-normal text-ink/70">(optional)</span>
          </label>
          <input id="coupon-max" inputMode="decimal" value={max} onChange={(e) => setMax(decimalOnly(e.target.value))} className={fieldClass} />
          <p className="mt-1.5 text-xs text-ink/70">The most one order can get off. If empty, there is no limit.</p>
        </div>
        <div>
          <label htmlFor="coupon-start" className={labelClass}>
            Start date
          </label>
          <input id="coupon-start" type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} className={fieldClass} />
        </div>
        <div>
          <label htmlFor="coupon-expiry" className={labelClass}>
            Expiry date
          </label>
          <input id="coupon-expiry" type="date" value={expiresOn} min={startsOn} onChange={(e) => setExpiresOn(e.target.value)} className={fieldClass} />
          <p className="mt-1.5 text-xs text-ink/70">Works until the end of this day.</p>
        </div>
      </div>
      <fieldset>
        <legend className={labelClass}>Where can it be used?</legend>
        <div className="space-y-2 text-sm text-ink">
          <label className="flex items-center gap-2.5">
            <input type="radio" name="coupon-scope" checked={!limited} onChange={() => setLimited(false)} className="accent-brand" /> All products
          </label>
          <label className="flex items-center gap-2.5">
            <input type="radio" name="coupon-scope" checked={limited} onChange={() => setLimited(true)} className="accent-brand" /> Chosen catalogs
          </label>
        </div>
        {limited && (
          <div className="mt-3 rounded-xl border border-line p-4">
            {catalogs.length === 0 ? (
              <p className="text-sm text-ink/70">You have no catalogs yet.</p>
            ) : (
              <div className="flex max-h-40 flex-wrap gap-x-5 gap-y-2 overflow-y-auto">
                {catalogs.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={catalogIds.has(c.id)} onChange={() => toggleCatalog(c.id)} className="size-4 accent-brand" /> {c.name}
                  </label>
                ))}
              </div>
            )}
            <p className="mt-3 text-xs text-ink/70">Only people who can see a catalog can use the coupon on its products. It applies where it beats the catalog&apos;s own price.</p>
          </div>
        )}
      </fieldset>
      <label className="flex cursor-pointer items-center gap-3 text-sm font-medium text-ink">
        <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="size-4 accent-brand" /> Coupon is on
      </label>
      <FieldError id="coupon-form-error">{error}</FieldError>
      <button type="submit" disabled={saving} className={primaryButtonClass}>
        {saving ? "Saving…" : coupon ? "Save changes" : "Create coupon"}
      </button>
    </form>
  );
}

function DeleteForm({ coupon, onClose, onDone }: { coupon: CouponRow; onClose: () => void; onDone: (message: string) => void }) {
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  async function confirm() {
    setWorking(true);
    try {
      await api(`/api/coupons/${coupon.id}`, { method: "DELETE" });
      onDone("Coupon deleted");
    } catch (err) {
      setError(errorMessage(err)); // e.g. people have ordered with it
      setWorking(false);
    }
  }

  return (
    <>
      <DialogTitle>Delete {coupon.code}?</DialogTitle>
      <DialogDescription>This can&apos;t be undone. To pause it instead, edit the coupon and turn it off.</DialogDescription>
      <FieldError id="coupon-delete-error">{error}</FieldError>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onClose} disabled={working} className="h-11 rounded-lg border border-line px-5 text-sm font-medium text-ink transition hover:bg-surface">
          Cancel
        </button>
        <button
          type="button"
          onClick={() => void confirm()}
          disabled={working}
          className="h-11 rounded-lg bg-sale px-5 text-sm font-semibold text-white transition hover:bg-sale/90 disabled:opacity-60"
        >
          {working ? "Deleting…" : "Delete coupon"}
        </button>
      </div>
    </>
  );
}
