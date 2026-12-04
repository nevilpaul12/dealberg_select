"use client";

// The list on /organisation/catalogs, and the create/edit form shared with the catalog's own page.

import { BookOpen, ChevronRight, Plus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { SearchBox } from "@/components/organisation/EmployeesView";
import { type Cashback, CashbackFields, cashbackFromDraft, cashbackToDraft, decimalOnly } from "@/components/organisation/CashbackFields";
import { fromDraft, type Limit, LimitFields, PERIODS, toDraft } from "@/components/organisation/LimitFields";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FieldError, fieldClass, labelClass, primaryButtonClass } from "@/components/ui/form-styles";
import { StatusBadge } from "@/components/ui/status-badge";
import { api, type ApiUser, errorMessage } from "@/lib/api";
import { showToast } from "@/lib/toast";

type Named = { id: string; name: string };

export type CouponOption = { id: string; name: string; code: string; status: CatalogView["status"] };

/** PER_PRODUCT: an older catalog, with its own offer on each product. */
export type Benefit = { type: "PER_PRODUCT" | "DISCOUNT" | "COUPON" | "NONE"; percent: number | null; coupon: CouponOption | null };

export type CatalogView = {
  id: string;
  name: string;
  description: string | null;
  startsOn: string | null; // "YYYY-MM-DD"
  endsOn: string | null;
  isActive: boolean;
  status: "OFF" | "SCHEDULED" | "LIVE" | "ENDED";
  limit: Limit | null;
  cashback: Cashback | null;
  benefit: Benefit;
  everyone: boolean;
  teams: Named[];
  people: Named[];
  productCount: number;
};

const STATUS = {
  LIVE: { label: "Live", tone: "success" },
  SCHEDULED: { label: "Scheduled", tone: "pending" },
  ENDED: { label: "Ended", tone: "muted" },
  OFF: { label: "Off", tone: "muted" },
} as const;

export const CatalogStatusBadge = ({ status }: { status: CatalogView["status"] }) => <StatusBadge tone={STATUS[status].tone}>{STATUS[status].label}</StatusBadge>;

export function audienceText(c: Pick<CatalogView, "everyone" | "teams" | "people">) {
  if (c.everyone) return "Everyone in your company";
  const parts = [...c.teams.map((t) => t.name), ...c.people.map((p) => p.name)];
  return parts.length ? parts.join(", ") : "No one yet";
}

export function benefitText({ type, percent, coupon }: Benefit) {
  if (type === "DISCOUNT") return `${percent}% off`;
  if (type === "COUPON" && coupon) return `Coupon ${coupon.code}${coupon.status === "LIVE" ? "" : ` (${STATUS[coupon.status].label.toLowerCase()})`}`;
  return type === "PER_PRODUCT" ? "Own offer on each product" : "No discount";
}

export const limitText = (l: Limit) => `Up to ${l.quantity} per person, ${PERIODS.find((p) => p.value === l.period)!.label.toLowerCase()}`;

export function CatalogsView({ catalogs, teams, coupons, today }: { catalogs: CatalogView[]; teams: Named[]; coupons: CouponOption[]; today: string }) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-heading text-3xl font-extrabold leading-tight text-ink [font-stretch:118%]">Catalogs</h2>
          <p className="mt-1 text-sm text-ink/70">Products for your people, with a discount, a coupon or the normal price. Your company pays for the discounts.</p>
        </div>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brand px-5 text-sm font-medium text-white transition hover:bg-brand-deep"
        >
          <Plus className="size-4" /> Create catalog
        </button>
      </div>

      <div className="mt-8 overflow-hidden rounded-2xl border border-line">
        {catalogs.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <BookOpen className="mx-auto size-8 text-ink/70" />
            <p className="mt-3 font-medium text-ink">No catalogs yet</p>
            <p className="mt-1 text-sm text-ink/70">Create one, choose who it&apos;s for, then add products.</p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {catalogs.map((c) => (
              <li key={c.id}>
                <Link href={`/organisation/catalogs/${c.id}`} className="flex items-center gap-4 px-4 py-4 transition-colors hover:bg-surface/60">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink">{c.name}</span>
                    <span className="block truncate text-xs text-ink/70">
                      {audienceText(c)} · {benefitText(c.benefit)} · {c.productCount} {c.productCount === 1 ? "product" : "products"}
                      {c.limit && ` · ${limitText(c.limit)}`}
                    </span>
                  </span>
                  <CatalogStatusBadge status={c.status} />
                  <ChevronRight className="size-4 shrink-0 text-ink/70" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Dialog open={creating} onOpenChange={(o) => !o && setCreating(false)}>
        <DialogContent className="max-w-lg">
          <DialogTitle>Create catalog</DialogTitle>
          <DialogDescription>You&apos;ll add products on the next page.</DialogDescription>
          <CatalogForm
            catalog={null}
            teams={teams}
            coupons={coupons}
            today={today}
            onSaved={(id) => {
              setCreating(false);
              router.push(`/organisation/catalogs/${id}`);
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ───────────────────────── Create / edit form ─────────────────────────

type BenefitChoice = "DISCOUNT" | "COUPON" | "NONE";
const BENEFITS: { value: BenefitChoice; label: string }[] = [
  { value: "DISCOUNT", label: "Discount %" },
  { value: "COUPON", label: "Coupon" },
  { value: "NONE", label: "None" },
];

export function CatalogForm({
  catalog,
  teams,
  coupons,
  today,
  onSaved,
}: {
  catalog: CatalogView | null;
  teams: Named[];
  coupons: CouponOption[];
  /** Today in India, "YYYY-MM-DD". */
  today: string;
  onSaved: (id: string) => void;
}) {
  const [name, setName] = useState(catalog?.name ?? "");
  const [startsOn, setStartsOn] = useState(catalog ? (catalog.startsOn ?? "") : today);
  const [endsOn, setEndsOn] = useState(catalog?.endsOn ?? "");
  const old = catalog?.benefit.type === "PER_PRODUCT";
  // null = an older catalog that keeps its own offer on each product.
  const [benefit, setBenefit] = useState<BenefitChoice | null>(!catalog ? "DISCOUNT" : catalog.benefit.type === "PER_PRODUCT" ? null : catalog.benefit.type);
  const [percent, setPercent] = useState(String(catalog?.benefit.percent ?? ""));
  const [couponId, setCouponId] = useState(catalog?.benefit.coupon?.id ?? "");
  // The one it has stays in the list, even after it ended.
  const couponChoices = coupons.filter((c) => c.status === "LIVE" || c.status === "SCHEDULED" || c.id === catalog?.benefit.coupon?.id);
  const [isActive, setIsActive] = useState(catalog?.isActive ?? true);
  const [limit, setLimit] = useState(() => toDraft(catalog?.limit ?? null));
  const [cashback, setCashback] = useState(() => cashbackToDraft(catalog?.cashback ?? null));
  const [everyone, setEveryone] = useState(catalog?.everyone ?? true);
  const [teamIds, setTeamIds] = useState(() => new Set(catalog?.teams.map((t) => t.id)));
  const [people, setPeople] = useState<Named[]>(catalog?.people ?? []);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsedLimit = fromDraft(limit);
    const off = Number(percent);
    if (!name.trim()) return setError("Name is required");
    if (startsOn && endsOn && endsOn < startsOn) return setError("The last day can't be before the first day");
    if (!everyone && !teamIds.size && !people.length) return setError("Choose at least one team or person");
    if (benefit === "DISCOUNT" && !(percent !== "" && off > 0 && off < 100)) return setError("Enter a discount between 0 and 100%");
    if (benefit === "COUPON" && !couponId) return setError("Choose a coupon");
    if ("error" in parsedLimit) return setError(parsedLimit.error);
    const parsedCashback = cashbackFromDraft(cashback);
    if ("error" in parsedCashback) return setError(parsedCashback.error);

    const body = {
      name,
      startsOn: startsOn || null,
      endsOn: endsOn || null,
      isActive,
      limit: parsedLimit.limit,
      cashback: parsedCashback.cashback,
      ...(benefit && { benefit: benefit === "DISCOUNT" ? { type: benefit, percent: off } : benefit === "COUPON" ? { type: benefit, couponId } : { type: benefit } }),
      audience: everyone ? { everyone: true } : { teamIds: [...teamIds], userIds: people.map((p) => p.id) },
    };
    setSaving(true);
    try {
      const saved = await api<{ id: string }>(catalog ? `/api/catalogs/${catalog.id}` : "/api/catalogs", { method: catalog ? "PATCH" : "POST", body });
      showToast(catalog ? "Catalog saved" : "Catalog created", "info");
      onSaved(saved.id);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const toggleTeam = (id: string) =>
    setTeamIds((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <form onSubmit={submit} noValidate className="mt-6 space-y-5">
      <div>
        <label htmlFor="catalog-name" className={labelClass}>
          Name
        </label>
        <input id="catalog-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={150} autoComplete="off" placeholder="e.g. Diwali offers" className={fieldClass} />
        <p className="mt-1.5 text-xs text-ink/70">Your people see this name next to the price.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="catalog-start" className={labelClass}>
            First day
          </label>
          <input id="catalog-start" type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} className={fieldClass} />
        </div>
        <div>
          <label htmlFor="catalog-end" className={labelClass}>
            Last day <span className="font-normal text-ink/70">(optional)</span>
          </label>
          <input id="catalog-end" type="date" value={endsOn} onChange={(e) => setEndsOn(e.target.value)} className={fieldClass} />
        </div>
      </div>

      <fieldset>
        <legend className={labelClass}>What do people get?</legend>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink">
          {BENEFITS.map((b) => (
            <label key={b.value} className="flex items-center gap-2.5">
              <input type="radio" name="benefit" checked={benefit === b.value} onChange={() => setBenefit(b.value)} className="accent-brand" /> {b.label}
            </label>
          ))}
        </div>
        {old && <p className="mt-2 text-xs text-ink/70">{benefit === null ? "This catalog has its own offer on each product. Choose one to replace them all." : "Saving replaces the offers on its products."}</p>}
        {benefit === "DISCOUNT" && (
          <div className="mt-4">
            <label htmlFor="catalog-percent" className={labelClass}>
              Discount on every product (%)
            </label>
            <input id="catalog-percent" inputMode="decimal" value={percent} onChange={(e) => setPercent(decimalOnly(e.target.value))} className={fieldClass} />
            <p className="mt-1.5 text-xs text-ink/70">Your company pays for this discount.</p>
          </div>
        )}
        {benefit === "COUPON" && (
          <div className="mt-4">
            <label htmlFor="catalog-coupon" className={labelClass}>
              Coupon
            </label>
            <select id="catalog-coupon" value={couponId} onChange={(e) => setCouponId(e.target.value)} className={fieldClass}>
              <option value="" disabled>
                {couponChoices.length ? "Choose a coupon" : "You have no coupons yet. Create one on the Coupons page"}
              </option>
              {couponChoices.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} ({c.name}
                  {c.status !== "LIVE" && `, ${STATUS[c.status].label.toLowerCase()}`})
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-ink/70">Your people see the code on the catalog and enter it at checkout. It can be used on every product in this catalog.</p>
          </div>
        )}
        {benefit === "NONE" && <p className="mt-2 text-xs text-ink/70">Your people see these products together, at the normal price.</p>}
      </fieldset>

      <fieldset>
        <legend className={labelClass}>Who is it for?</legend>
        <div className="space-y-2 text-sm text-ink">
          <label className="flex items-center gap-2.5">
            <input type="radio" name="audience" checked={everyone} onChange={() => setEveryone(true)} className="accent-brand" /> Everyone in your company
          </label>
          <label className="flex items-center gap-2.5">
            <input type="radio" name="audience" checked={!everyone} onChange={() => setEveryone(false)} className="accent-brand" /> Chosen teams and people
          </label>
        </div>
        {!everyone && (
          <div className="mt-4 space-y-4 rounded-xl border border-line p-4">
            <div>
              <p className="text-xs font-medium text-ink/70">Teams</p>
              {teams.length === 0 ? (
                <p className="mt-2 text-sm text-ink/70">You have no teams yet.</p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
                  {teams.map((t) => (
                    <label key={t.id} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={teamIds.has(t.id)} onChange={() => toggleTeam(t.id)} className="size-4 accent-brand" /> {t.name}
                    </label>
                  ))}
                </div>
              )}
            </div>
            <PeoplePicker people={people} onChange={setPeople} />
          </div>
        )}
      </fieldset>

      <LimitFields
        id="catalog-limit"
        label="Limit how many items one person can buy from this catalog"
        hint={
          benefit === "NONE"
            ? "Once someone reaches it, they can't order these products until it starts again."
            : "After that, they pay the normal price until it starts again. When this is off, only your overall limit (Settings) applies, if you set one."
        }
        draft={limit}
        onChange={setLimit}
      />

      <CashbackFields
        id="catalog-cashback"
        label="Give cashback on items bought from this catalog"
        hint="It replaces your general cashback (Settings) for these items. Your company pays for it."
        draft={cashback}
        onChange={setCashback}
      />

      <label className="flex cursor-pointer items-center gap-3 text-sm font-medium text-ink">
        <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="size-4 accent-brand" /> Catalog is on
      </label>

      <FieldError id="catalog-error">{error}</FieldError>
      <button type="submit" disabled={saving} className={primaryButtonClass}>
        {saving ? "Saving…" : catalog ? "Save changes" : "Create catalog"}
      </button>
    </form>
  );
}

function PeoplePicker({ people, onChange }: { people: Named[]; onChange: (p: Named[]) => void }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Named[]>([]);

  useEffect(() => {
    if (!q) return;
    const ctrl = new AbortController();
    api<ApiUser[]>(`/api/users?${new URLSearchParams({ q, isActive: "true", limit: "8" })}`, { signal: ctrl.signal })
      .then((users) => setFound(users.map((u) => ({ id: u.id, name: [u.firstName, u.lastName].filter(Boolean).join(" ") }))))
      .catch((err) => {
        if (!ctrl.signal.aborted) showToast(errorMessage(err));
      });
    return () => ctrl.abort();
  }, [q]);

  const choices = q ? found.filter((f) => !people.some((p) => p.id === f.id)) : [];

  return (
    <div>
      <p className="text-xs font-medium text-ink/70">People</p>
      {people.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {people.map((p) => (
            <li key={p.id} className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 py-1 pl-3 pr-1.5 text-xs font-medium text-ink">
              {p.name}
              <button type="button" aria-label={`Remove ${p.name}`} onClick={() => onChange(people.filter((x) => x.id !== p.id))} className="grid size-5 place-items-center rounded-full hover:bg-line">
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex">
        <SearchBox initial="" onSearch={setQ} />
      </div>
      {choices.length > 0 && (
        <ul className="mt-2 divide-y divide-line rounded-xl border border-line">
          {choices.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => onChange([...people, c])} className="w-full px-3.5 py-2 text-left text-sm transition hover:bg-surface">
                {c.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
