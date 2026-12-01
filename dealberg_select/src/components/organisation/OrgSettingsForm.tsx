"use client";

// The organisation profile form on /organisation/settings.
//
// Saves with PATCH /api/organizations/:id. The server decides what an ORG_ADMIN may change and
// re-validates everything. The checks here only give instant feedback.
// After saving: router.refresh() re-renders the server parts (the header shows the new name and logo),
// and refreshSession() updates the account menu, which reads the org name from the client session.

import { BadgeCheck, Lock, Mail } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { FieldError, fieldClass, labelClass } from "@/components/ui/form-styles";
import { StatusBadge } from "@/components/ui/status-badge";
import { api, ApiError, errorMessage } from "@/lib/api";
import { refreshSession } from "@/lib/auth";
import { showToast } from "@/lib/toast";
import { cn } from "@/lib/utils";

// ───────────────────────── Types & options ─────────────────────────

type OrgSize = "MICRO" | "SMALL" | "MEDIUM" | "LARGE" | "ENTERPRISE";
type OrgCategory = "TECHNOLOGY" | "FINANCE" | "HEALTHCARE" | "MANUFACTURING" | "RETAIL" | "EDUCATION" | "GOVERNMENT" | "OTHER";
type OrgStatus = "ACTIVE" | "INACTIVE";

type Address = { line1: string; line2: string | null; landmark: string | null; city: string; state: string; pincode: string };

export type OrgSettings = {
  id: string;
  name: string;
  size: OrgSize | null;
  category: OrgCategory | null;
  email: string | null;
  logoUrl: string | null;
  gstin: string | null;
  status: OrgStatus;
  domains: { domain: string; primary: boolean }[];
  address: Address | null;
};

const SIZES: { value: OrgSize; label: string }[] = [
  { value: "MICRO", label: "1–10 employees" },
  { value: "SMALL", label: "11–50 employees" },
  { value: "MEDIUM", label: "51–200 employees" },
  { value: "LARGE", label: "201–1,000 employees" },
  { value: "ENTERPRISE", label: "1,000+ employees" },
];

const CATEGORIES: { value: OrgCategory; label: string }[] = [
  { value: "TECHNOLOGY", label: "Technology" },
  { value: "FINANCE", label: "Finance" },
  { value: "HEALTHCARE", label: "Healthcare" },
  { value: "MANUFACTURING", label: "Manufacturing" },
  { value: "RETAIL", label: "Retail" },
  { value: "EDUCATION", label: "Education" },
  { value: "GOVERNMENT", label: "Government" },
  { value: "OTHER", label: "Other" },
];

const STATUS: Record<OrgStatus, { label: string; tone: "success" | "pending" | "muted" | "info" }> = {
  ACTIVE: { label: "Active", tone: "success" },
  INACTIVE: { label: "Inactive", tone: "muted" },
};

// Every form value is a string ("" = empty); converting to null/undefined happens once, on save.
type Values = {
  name: string;
  category: string;
  size: string;
  email: string;
  logoUrl: string;
  line1: string;
  line2: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
};
type Field = keyof Values;
const ADDRESS_FIELDS = ["line1", "line2", "landmark", "city", "state", "pincode"] as const;
const FIELDS: readonly Field[] = ["name", "category", "size", "email", "logoUrl", ...ADDRESS_FIELDS];

const toValues = (o: OrgSettings): Values => ({
  name: o.name,
  category: o.category ?? "",
  size: o.size ?? "",
  email: o.email ?? "",
  logoUrl: o.logoUrl ?? "",
  line1: o.address?.line1 ?? "",
  line2: o.address?.line2 ?? "",
  landmark: o.address?.landmark ?? "",
  city: o.address?.city ?? "",
  state: o.address?.state ?? "",
  pincode: o.address?.pincode ?? "",
});

const isLogoUrl = (v: string) => v.startsWith("/") || /^https?:\/\//.test(v);

// ───────────────────────── Form ─────────────────────────

export function OrgSettingsForm({ org }: { org: OrgSettings }) {
  const router = useRouter();
  const [isRefreshing, startTransition] = useTransition();
  const [saved, setSaved] = useState(() => toValues(org)); // what the server has
  const [values, setValues] = useState(saved);
  const [errors, setErrors] = useState<Partial<Record<Field | "form", string>>>({});
  const [saving, setSaving] = useState(false);
  const [logoBroken, setLogoBroken] = useState(false);

  const dirty = FIELDS.some((k) => values[k] !== saved[k]);
  const hasAddress = ADDRESS_FIELDS.some((k) => values[k].trim());

  const set = (field: Field) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setErrors((er) => ({ ...er, [field]: undefined, form: undefined }));
    if (field === "logoUrl") setLogoBroken(false);
  };

  function validate() {
    const er: typeof errors = {};
    if (!values.name.trim()) er.name = "Organisation name is required";
    if (values.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email.trim())) er.email = "Enter a valid email address";
    if (values.logoUrl.trim() && !isLogoUrl(values.logoUrl.trim())) er.logoUrl = "Use a full link starting with https://";
    // The address is optional, but once any part is filled in, the postal essentials are required.
    if (hasAddress) {
      if (!values.line1.trim()) er.line1 = "Required";
      if (!values.city.trim()) er.city = "Required";
      if (!values.state.trim()) er.state = "Required";
      if (!/^[1-9]\d{5}$/.test(values.pincode.trim())) er.pincode = "Enter a valid 6-digit PIN code";
    } else if (org.address) {
      er.line1 = "The address can't be removed, only changed";
    }
    return er;
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const er = validate();
    setErrors(er);
    if (Object.keys(er).length) return;

    const t = (v: string) => v.trim();
    // Empty optional fields are sent as null, which clears them on the server.
    const body: Record<string, unknown> = {
      name: t(values.name),
      category: values.category || null,
      size: values.size || null,
      email: t(values.email) || null,
      logoUrl: t(values.logoUrl) || null,
    };
    if (hasAddress && ADDRESS_FIELDS.some((k) => values[k] !== saved[k])) {
      body.address = {
        type: "WORK",
        line1: t(values.line1),
        line2: t(values.line2) || null,
        landmark: t(values.landmark) || null,
        city: t(values.city),
        state: t(values.state),
        pincode: t(values.pincode),
      };
    }

    setSaving(true);
    try {
      await api(`/api/organizations/${org.id}`, { method: "PATCH", body });
      setSaved(values);
      showToast("Organisation details saved", "info");
      void refreshSession(); // the account menu shows the org name
      startTransition(() => router.refresh()); // header name + logo
    } catch (err) {
      setErrors(serverErrors(err));
    } finally {
      setSaving(false);
    }
  }

  const input = (field: Field, extra?: React.InputHTMLAttributes<HTMLInputElement>) => (
    <input
      id={`org-${field}`}
      value={values[field]}
      onChange={set(field)}
      aria-invalid={!!errors[field] || undefined}
      aria-describedby={errors[field] ? `org-${field}-error` : undefined}
      className={fieldClass}
      {...extra}
    />
  );

  const logo = values.logoUrl.trim();

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <form onSubmit={save} noValidate className="min-w-0 space-y-6">
        {/* Profile */}
        <section className="rounded-2xl border border-line p-5 md:p-6" aria-labelledby="profile-title">
          <h2 id="profile-title" className="font-heading text-lg font-semibold tracking-tight text-ink">
            Organisation profile
          </h2>
          <p className="mt-1 text-sm text-ink/55">Shown to your employees across DealBerg Select.</p>

          <div className="mt-6 space-y-4">
            <div>
              <label htmlFor="org-name" className={labelClass}>
                Organisation name
              </label>
              {input("name", { maxLength: 150, autoComplete: "organization" })}
              <FieldError id="org-name-error">{errors.name}</FieldError>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="org-category" className={labelClass}>
                  Industry
                </label>
                <select id="org-category" value={values.category} onChange={set("category")} className={fieldClass}>
                  <option value="">Not specified</option>
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="org-size" className={labelClass}>
                  Company size
                </label>
                <select id="org-size" value={values.size} onChange={set("size")} className={fieldClass}>
                  <option value="">Not specified</option>
                  {SIZES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="org-email" className={labelClass}>
                Contact email <span className="font-normal text-ink/40">(optional)</span>
              </label>
              {input("email", { type: "email", maxLength: 150, placeholder: "hr@company.com" })}
              <FieldError id="org-email-error">{errors.email}</FieldError>
            </div>

            <div>
              <label htmlFor="org-logoUrl" className={labelClass}>
                Logo link <span className="font-normal text-ink/40">(optional)</span>
              </label>
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-surface">
                  {logo && isLogoUrl(logo) && !logoBroken ? (
                    <Image src={logo} alt="" width={44} height={44} unoptimized className="size-full object-contain p-1" onError={() => setLogoBroken(true)} />
                  ) : (
                    <span className="font-heading text-sm font-semibold text-ink/50">{(values.name.trim() || "?").charAt(0).toUpperCase()}</span>
                  )}
                </span>
                <div className="flex-1">
                  {input("logoUrl", { type: "url", maxLength: 255, placeholder: "https://company.com/logo.png" })}
                  <FieldError id="org-logoUrl-error">{errors.logoUrl}</FieldError>
                  {logoBroken && !errors.logoUrl && <p className="mt-1.5 text-xs text-gold">We couldn&apos;t load an image from this link.</p>}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Address */}
        <section className="rounded-2xl border border-line p-5 md:p-6" aria-labelledby="address-title">
          <h2 id="address-title" className="font-heading text-lg font-semibold tracking-tight text-ink">
            Office address
          </h2>
          <p className="mt-1 text-sm text-ink/55">Your registered office, used on records and invoices.</p>

          <div className="mt-6 space-y-4">
            <div>
              <label htmlFor="org-line1" className={labelClass}>
                Address line 1
              </label>
              {input("line1", { maxLength: 255, autoComplete: "address-line1", placeholder: "Building, street" })}
              <FieldError id="org-line1-error">{errors.line1}</FieldError>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="org-line2" className={labelClass}>
                  Address line 2 <span className="font-normal text-ink/40">(optional)</span>
                </label>
                {input("line2", { maxLength: 255, autoComplete: "address-line2" })}
              </div>
              <div>
                <label htmlFor="org-landmark" className={labelClass}>
                  Landmark <span className="font-normal text-ink/40">(optional)</span>
                </label>
                {input("landmark", { maxLength: 100 })}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="org-city" className={labelClass}>
                  City
                </label>
                {input("city", { maxLength: 100, autoComplete: "address-level2" })}
                <FieldError id="org-city-error">{errors.city}</FieldError>
              </div>
              <div>
                <label htmlFor="org-state" className={labelClass}>
                  State
                </label>
                {input("state", { maxLength: 100, autoComplete: "address-level1" })}
                <FieldError id="org-state-error">{errors.state}</FieldError>
              </div>
              <div>
                <label htmlFor="org-pincode" className={labelClass}>
                  PIN code
                </label>
                {input("pincode", { inputMode: "numeric", maxLength: 6, autoComplete: "postal-code" })}
                <FieldError id="org-pincode-error">{errors.pincode}</FieldError>
              </div>
            </div>
          </div>
        </section>

        {errors.form && (
          <p role="alert" className="rounded-lg bg-sale/10 px-3.5 py-2.5 text-sm font-medium text-sale">
            {errors.form}
          </p>
        )}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
          {dirty && (
            <button
              type="button"
              onClick={() => {
                setValues(saved);
                setErrors({});
              }}
              disabled={saving}
              className="h-11 rounded-full px-5 text-sm font-medium text-ink/60 transition hover:text-ink"
            >
              Discard changes
            </button>
          )}
          <button
            type="submit"
            disabled={!dirty || saving || isRefreshing}
            className="inline-flex h-11 items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold text-white transition hover:bg-brand-deep disabled:cursor-not-allowed disabled:opacity-40"
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>

      {/* Verified details: read-only for org admins */}
      <aside className="h-fit min-w-0 rounded-2xl border border-line bg-surface p-5 md:p-6 lg:sticky lg:top-24">
        <h2 className="flex items-center gap-2 font-heading text-lg font-semibold tracking-tight text-ink">
          <BadgeCheck className="size-5" /> Verified by DealBerg
        </h2>
        <p className="mt-1 text-sm text-ink/55">These were checked when your organisation was approved.</p>

        <dl className="mt-5 space-y-4 text-sm">
          <div>
            <dt className="text-ink/50">Status</dt>
            <dd className="mt-1">
              <StatusBadge tone={STATUS[org.status].tone}>{STATUS[org.status].label}</StatusBadge>
            </dd>
          </div>
          <div>
            <dt className="text-ink/50">GSTIN</dt>
            <dd className="mt-1 font-mono text-ink">{org.gstin ?? <span className="font-sans text-ink/40">Not on file</span>}</dd>
          </div>
          <div>
            <dt className="text-ink/50">Email domains</dt>
            <dd className="mt-1.5 flex flex-wrap gap-1.5">
              {org.domains.map((d) => (
                <span
                  key={d.domain}
                  className={cn("rounded-full px-2.5 py-1 text-xs font-medium", d.primary ? "bg-ink text-white" : "bg-white text-ink ring-1 ring-line")}
                >
                  @{d.domain}
                  {d.primary && <span className="sr-only"> (primary)</span>}
                </span>
              ))}
            </dd>
            <p className="mt-1.5 text-xs text-ink/45">Anyone with an email on these domains can join as an employee.</p>
          </div>
        </dl>

        <div className="mt-5 flex gap-2.5 border-t border-line pt-4 text-xs leading-relaxed text-ink/55">
          <Lock className="mt-0.5 size-3.5 shrink-0" />
          <p>
            To change these, email{" "}
            <a href="mailto:support@dealberg.com" className="inline-flex items-center gap-1 font-medium text-ink underline-offset-2 hover:underline">
              <Mail className="size-3" /> support@dealberg.com
            </a>
          </p>
        </div>
      </aside>
    </div>
  );
}

/** 400 → details [{ field: "address.pincode", message }] ; anything else → a form-level message. */
function serverErrors(err: unknown): Partial<Record<Field | "form", string>> {
  if (!(err instanceof ApiError)) return { form: errorMessage(err) };
  const out: Partial<Record<Field | "form", string>> = {};
  if (Array.isArray(err.details)) {
    for (const d of err.details as { field?: string; message: string }[]) {
      const key = d.field?.replace(/^address\./, "") as Field | undefined;
      if (key && FIELDS.includes(key)) out[key] ??= d.message;
    }
  }
  if (!Object.keys(out).length) out.form = err.message;
  return out;
}
