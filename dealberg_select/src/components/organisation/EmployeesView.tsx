"use client";

// The interactive half of /organisation/employees. The page (a Server Component) hands us the rows;
// we handle filters, the add/edit dialog and deactivation.
//
// Every change goes through the real API (/api/users). The server re-checks every rule:
// own org only, email on the org's domain, phone required, can't demote or disable yourself.
// The checks here exist only to give faster, friendlier feedback.
// After a change we call router.refresh(): Next.js re-runs the Server Component and swaps in
// fresh rows, so the server stays the single source of truth for the list.

import { Pencil, Plus, Search, UserRoundCheck, UserRoundX, Users } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState, useTransition } from "react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FieldError, fieldClass, labelClass, primaryButtonClass } from "@/components/ui/form-styles";
import { StatusBadge } from "@/components/ui/status-badge";
import { api, ApiError, type ApiRole, type ApiUser, errorMessage, type PageMeta } from "@/lib/api";
import { initials } from "@/lib/auth";
import { formatPhone } from "@/lib/format";
import { showToast } from "@/lib/toast";
import { cn } from "@/lib/utils";

// ───────────────────────── Types ─────────────────────────

type OrgRole = Exclude<ApiRole, "SUPER_ADMIN">;

export type EmployeeRow = {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string;
  phone: string | null;
  role: ApiRole;
  gender: ApiUser["gender"];
  joiningDate: string | null; // "YYYY-MM-DD"
  isActive: boolean;
  createdAt: string;
};

type Filters = { q: string; role: string; isActive: string };

type Props = {
  me: { id: string };
  org: { name: string; domains: string[]; activeCount: number };
  rows: EmployeeRow[];
  meta: PageMeta;
  filters: Filters;
};

const ROLE_LABEL: Record<ApiRole, string> = { EMPLOYEE: "Employee", ORG_ADMIN: "Admin", SUPER_ADMIN: "DealBerg staff" };

const GENDERS: { value: NonNullable<ApiUser["gender"]>; label: string }[] = [
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
  { value: "OTHER", label: "Other" },
  { value: "PREFER_NOT_TO_SAY", label: "Prefer not to say" },
];

const STATUS_TABS = [
  { value: "", label: "All" },
  { value: "true", label: "Active" },
  { value: "false", label: "Deactivated" },
];

const fullName = (e: Pick<EmployeeRow, "firstName" | "lastName">) => [e.firstName, e.lastName].filter(Boolean).join(" ");
const shortDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });
const formatDay = (iso: string) => shortDate.format(new Date(iso.length === 10 ? `${iso}T00:00:00` : iso));

// ───────────────────────── Page ─────────────────────────

export function EmployeesView({ me, org, rows, meta, filters }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  // useTransition keeps the current table on screen (dimmed) while the server renders the next one.
  const [isPending, startTransition] = useTransition();
  const [editing, setEditing] = useState<EmployeeRow | "new" | null>(null);
  const [confirming, setConfirming] = useState<EmployeeRow | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  /** Filters are part of the URL, so the server reads them and the back button just works. */
  function navigate(next: Partial<Filters> & { page?: number }) {
    const merged = { ...filters, ...next };
    const params = new URLSearchParams();
    if (merged.q) params.set("q", merged.q);
    if (merged.role) params.set("role", merged.role);
    if (merged.isActive) params.set("isActive", merged.isActive);
    if (next.page && next.page > 1) params.set("page", String(next.page)); // any filter change → back to page 1
    const qs = params.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  const refresh = () => startTransition(() => router.refresh());

  async function reactivate(e: EmployeeRow) {
    setBusyId(e.id);
    try {
      await api(`/api/users/${e.id}`, { method: "PATCH", body: { isActive: true } });
      showToast(`${fullName(e)} can sign in again`, "info");
      refresh();
    } catch (err) {
      showToast(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      {/* Header (the org name and tabs come from <OrgShell>) */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-heading text-3xl font-extrabold leading-tight text-ink [font-stretch:118%]">Employees</h2>
          <p className="mt-1 text-sm text-ink/70">
            {org.activeCount} active {org.activeCount === 1 ? "member" : "members"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing("new")}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brand px-5 text-sm font-medium text-white transition hover:bg-brand-deep"
        >
          <Plus className="size-4" /> Add employee
        </button>
      </div>

      {/* Filters */}
      <div className="mt-8 flex flex-col gap-3 md:flex-row md:items-center">
        <SearchBox initial={filters.q} onSearch={(q) => navigate({ q })} />
        <div role="tablist" aria-label="Status" className="flex rounded-full border border-line bg-surface p-1">
          {STATUS_TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={filters.isActive === t.value}
              onClick={() => navigate({ isActive: t.value })}
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-medium transition",
                filters.isActive === t.value ? "bg-white text-ink shadow-sm" : "text-ink/70 hover:text-ink",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <select
          aria-label="Role"
          value={filters.role}
          onChange={(e) => navigate({ role: e.target.value })}
          className={cn(fieldClass, "md:w-44")}
        >
          <option value="">All roles</option>
          <option value="EMPLOYEE">Employees</option>
          <option value="ORG_ADMIN">Admins</option>
        </select>
      </div>

      {/* Table */}
      <div className={cn("mt-6 overflow-hidden rounded-2xl border border-line transition-opacity", isPending && "opacity-60")} aria-busy={isPending}>
        {rows.length === 0 ? (
          <EmptyState filtered={!!(filters.q || filters.role || filters.isActive)} onAdd={() => setEditing("new")} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-surface text-xs font-medium tracking-wider text-ink/70">
                <tr>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Phone</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Joined</th>
                  <th className="px-4 py-3 text-right font-medium">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((e) => {
                  const isSelf = e.id === me.id;
                  return (
                    <tr key={e.id} className={cn("transition-colors hover:bg-surface/60", !e.isActive && "text-ink/70")}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft font-heading text-xs font-bold text-brand">
                            {initials(fullName(e))}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-ink">
                              {fullName(e)}
                              {isSelf && <span className="ml-2 rounded-full bg-surface-2 px-2 py-0.5 text-sm font-medium text-ink/70">You</span>}
                            </p>
                            <p className="truncate text-xs text-ink/70">{e.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 tabular-nums">{e.phone ? formatPhone(e.phone) : <span className="text-ink/70">—</span>}</td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2.5 py-1 text-xs font-medium",
                            e.role === "ORG_ADMIN" ? "bg-ink text-white" : "bg-surface-2 text-ink/70",
                          )}
                        >
                          {ROLE_LABEL[e.role]}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {e.isActive ? <StatusBadge tone="success">Active</StatusBadge> : <StatusBadge tone="muted">Deactivated</StatusBadge>}
                      </td>
                      <td className="px-4 py-3 text-ink/70">{formatDay(e.joiningDate ?? e.createdAt)}</td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          <IconButton label={`Edit ${fullName(e)}`} onClick={() => setEditing(e)}>
                            <Pencil className="size-4" />
                          </IconButton>
                          {e.isActive ? (
                            <IconButton
                              label={isSelf ? "You can't deactivate yourself" : `Deactivate ${fullName(e)}`}
                              disabled={isSelf}
                              onClick={() => setConfirming(e)}
                              danger
                            >
                              <UserRoundX className="size-4" />
                            </IconButton>
                          ) : (
                            <IconButton label={`Reactivate ${fullName(e)}`} disabled={busyId === e.id} onClick={() => void reactivate(e)}>
                              <UserRoundCheck className="size-4" />
                            </IconButton>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {meta.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-ink/70">
          <p>
            Page {meta.page} of {meta.totalPages} · {meta.total} people
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={meta.page <= 1}
              onClick={() => navigate({ page: meta.page - 1 })}
              className="h-9 rounded-lg border border-line px-4 font-medium text-ink transition hover:bg-surface disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={meta.page >= meta.totalPages}
              onClick={() => navigate({ page: meta.page + 1 })}
              className="h-9 rounded-lg border border-line px-4 font-medium text-ink transition hover:bg-surface disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* key= remounts the form for each person, so it never shows the previous person's values. */}
      <EmployeeFormDialog
        key={editing === "new" ? "new" : (editing?.id ?? "closed")}
        open={editing !== null}
        employee={editing === "new" ? null : editing}
        isSelf={editing !== null && editing !== "new" && editing.id === me.id}
        domains={org.domains}
        onClose={() => setEditing(null)}
        onSaved={(message) => {
          setEditing(null);
          showToast(message, "info");
          refresh();
        }}
      />

      <DeactivateDialog
        employee={confirming}
        onClose={() => setConfirming(null)}
        onDone={(e) => {
          setConfirming(null);
          showToast(`${fullName(e)} has been deactivated`, "info");
          refresh();
        }}
      />
    </div>
  );
}

// ───────────────────────── Pieces ─────────────────────────

/** Waits until typing pauses (350 ms) before searching, so we don't hit the server on every key. */
export function SearchBox({
  initial,
  onSearch,
  label = "Search employees",
  placeholder = "Search by name, email or phone",
}: {
  initial: string;
  onSearch: (q: string) => void;
  label?: string;
  placeholder?: string;
}) {
  const [value, setValue] = useState(initial);
  // useEffectEvent: always calls the latest onSearch without making it an effect dependency
  // (otherwise every re-render would restart the timer).
  const search = useEffectEvent((q: string) => onSearch(q));
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false; // don't search on mount: the server already applied ?q=
      return;
    }
    const t = window.setTimeout(() => search(value.trim()), 350);
    return () => window.clearTimeout(t);
  }, [value]);

  return (
    <label className="relative flex-1">
      <span className="sr-only">{label}</span>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink/70" />
      <input
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className={cn(fieldClass, "pl-10")}
      />
    </label>
  );
}

export function IconButton({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "grid size-9 place-items-center rounded-full text-ink/70 transition hover:bg-surface-2 hover:text-ink disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent",
        danger && "hover:bg-sale/10 hover:text-sale",
      )}
    >
      {children}
    </button>
  );
}

function EmptyState({ filtered, onAdd }: { filtered: boolean; onAdd: () => void }) {
  return (
    <div className="px-6 py-16 text-center">
      <Users className="mx-auto size-8 text-ink/70" />
      <p className="mt-3 font-medium text-ink">{filtered ? "No one matches these filters" : "No employees yet"}</p>
      <p className="mt-1 text-sm text-ink/70">
        {filtered ? "Try a different search or clear the filters." : "Add your first employee to give them access to member prices."}
      </p>
      {!filtered && (
        <button type="button" onClick={onAdd} className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-ink px-5 text-sm font-medium text-white">
          <Plus className="size-4" /> Add employee
        </button>
      )}
    </div>
  );
}

// ───────────────────────── Add / edit form ─────────────────────────

type FormValues = { firstName: string; lastName: string; email: string; phone: string; role: OrgRole; gender: string; joiningDate: string };
type FieldName = keyof FormValues;

const PHONE_RE = /^(\+91)?[6-9]\d{9}$/;

function EmployeeFormDialog({
  open,
  employee,
  isSelf,
  domains,
  onClose,
  onSaved,
}: {
  open: boolean;
  employee: EmployeeRow | null;
  isSelf: boolean;
  domains: string[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const isNew = employee === null;
  const [values, setValues] = useState<FormValues>(() => ({
    firstName: employee?.firstName ?? "",
    lastName: employee?.lastName ?? "",
    email: employee?.email ?? "",
    phone: employee?.phone ? formatPhone(employee.phone) : "", // "+91 98765 43210"; the server normalises it back
    role: employee?.role === "ORG_ADMIN" ? "ORG_ADMIN" : "EMPLOYEE",
    gender: employee?.gender ?? "",
    joiningDate: employee?.joiningDate ?? "",
  }));
  const [errors, setErrors] = useState<Partial<Record<FieldName | "form", string>>>({});
  const [saving, setSaving] = useState(false);

  const set = (field: FieldName) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setErrors((er) => ({ ...er, [field]: undefined, form: undefined }));
  };

  /** Same rules the server applies, checked here first so mistakes show instantly. */
  function validate(): typeof errors {
    const er: typeof errors = {};
    if (!values.firstName.trim()) er.firstName = "First name is required";
    if (isNew) {
      const email = values.email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) er.email = "Enter a valid email address";
      else if (!domains.includes(email.split("@")[1] ?? "")) er.email = `Use a work email ending in ${domains.map((d) => "@" + d).join(" or ")}`;
    }
    const phone = values.phone.replace(/[\s-]/g, "");
    if (!phone) {
      // Admin-created users must have a phone; existing ones that signed up without one may stay blank.
      if (isNew || employee?.phone) er.phone = "Phone number is required";
    } else if (!PHONE_RE.test(phone)) er.phone = "Enter a valid 10-digit Indian mobile number";
    return er;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const er = validate();
    setErrors(er);
    if (Object.keys(er).length) return;

    // Only send fields that have a value: the API treats a missing field as "leave it as it is".
    const body: Record<string, string> = { firstName: values.firstName.trim() };
    if (values.lastName.trim()) body.lastName = values.lastName.trim();
    if (values.phone.trim()) body.phone = values.phone.trim();
    if (values.gender) body.gender = values.gender;
    if (values.joiningDate) body.joiningDate = values.joiningDate;
    if (!isSelf) body.role = values.role; // the server refuses a change to your own role
    if (isNew) body.email = values.email.trim().toLowerCase();

    setSaving(true);
    try {
      const user = isNew
        ? await api<ApiUser>("/api/users", { method: "POST", body })
        : await api<ApiUser>(`/api/users/${employee.id}`, { method: "PATCH", body });
      onSaved(isNew ? `${fullName(user)} has been added` : `${fullName(user)} has been updated`);
    } catch (err) {
      setErrors(serverErrors(err));
    } finally {
      setSaving(false);
    }
  }

  const fieldProps = (field: FieldName) => ({
    id: `emp-${field}`,
    value: values[field],
    onChange: set(field),
    "aria-invalid": !!errors[field] || undefined,
    "aria-describedby": errors[field] ? `emp-${field}-error` : undefined,
    className: fieldClass,
  });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogTitle>{isNew ? "Add employee" : `Edit ${employee ? fullName(employee) : ""}`}</DialogTitle>
        <DialogDescription>
          {isNew
            ? "They can sign in straight away with a one-time code sent to their work email."
            : "Changes apply on their next page load."}
        </DialogDescription>

        <form onSubmit={submit} noValidate className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="emp-firstName" className={labelClass}>
                First name
              </label>
              <input {...fieldProps("firstName")} autoComplete="off" maxLength={50} autoFocus />
              <FieldError id="emp-firstName-error">{errors.firstName}</FieldError>
            </div>
            <div>
              <label htmlFor="emp-lastName" className={labelClass}>
                Last name <span className="font-normal text-ink/70">(optional)</span>
              </label>
              <input {...fieldProps("lastName")} autoComplete="off" maxLength={50} />
              <FieldError id="emp-lastName-error">{errors.lastName}</FieldError>
            </div>
          </div>

          <div>
            <label htmlFor="emp-email" className={labelClass}>
              Work email
            </label>
            <input
              {...fieldProps("email")}
              type="email"
              autoComplete="off"
              disabled={!isNew}
              placeholder={domains[0] ? `name@${domains[0]}` : undefined}
            />
            <FieldError id="emp-email-error">{errors.email}</FieldError>
            {!isNew && !errors.email && <p className="mt-1.5 text-xs text-ink/70">Email can&apos;t be changed. It&apos;s how they sign in.</p>}
          </div>

          <div>
            <label htmlFor="emp-phone" className={labelClass}>
              Mobile number
            </label>
            <input {...fieldProps("phone")} type="tel" inputMode="tel" autoComplete="off" placeholder="98765 43210" />
            <FieldError id="emp-phone-error">{errors.phone}</FieldError>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="emp-role" className={labelClass}>
                Role
              </label>
              <select {...fieldProps("role")} disabled={isSelf}>
                <option value="EMPLOYEE">Employee</option>
                <option value="ORG_ADMIN">Admin</option>
              </select>
              <FieldError id="emp-role-error">{errors.role}</FieldError>
              {isSelf && <p className="mt-1.5 text-xs text-ink/70">You can&apos;t change your own role.</p>}
            </div>
            <div>
              <label htmlFor="emp-joiningDate" className={labelClass}>
                Joining date <span className="font-normal text-ink/70">(optional)</span>
              </label>
              <input {...fieldProps("joiningDate")} type="date" max={new Date().toISOString().slice(0, 10)} />
              <FieldError id="emp-joiningDate-error">{errors.joiningDate}</FieldError>
            </div>
          </div>

          <div>
            <label htmlFor="emp-gender" className={labelClass}>
              Gender <span className="font-normal text-ink/70">(optional)</span>
            </label>
            <select {...fieldProps("gender")}>
              <option value="">Not specified</option>
              {GENDERS.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label}
                </option>
              ))}
            </select>
          </div>

          {values.role === "ORG_ADMIN" && !isSelf && employee?.role !== "ORG_ADMIN" && (
            <p className="rounded-lg bg-gold-soft px-3.5 py-2.5 text-xs leading-relaxed text-gold">
              Admins can add, edit and deactivate everyone in {domains[0] ? `@${domains[0]}` : "your organisation"}.
            </p>
          )}

          {errors.form && (
            <p role="alert" className="rounded-lg bg-sale/10 px-3.5 py-2.5 text-sm font-medium text-sale">
              {errors.form}
            </p>
          )}

          <button type="submit" disabled={saving} className={cn(primaryButtonClass, "mt-2")}>
            {saving ? "Saving…" : isNew ? "Add employee" : "Save changes"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Turn an API error into form errors.
 *   400 → details: [{ field: "phone", message: "..." }]   (validation)
 *   409 → details: { fields: ["email"] }                   (already used by someone else)
 */
function serverErrors(err: unknown): Partial<Record<FieldName | "form", string>> {
  if (!(err instanceof ApiError)) return { form: errorMessage(err) };
  const out: Partial<Record<FieldName | "form", string>> = {};
  const known = (f: unknown): f is FieldName => typeof f === "string" && ["firstName", "lastName", "email", "phone", "role", "gender", "joiningDate"].includes(f);

  if (Array.isArray(err.details)) {
    for (const d of err.details as { field?: string; message: string }[]) {
      if (known(d.field)) out[d.field] ??= d.message;
    }
  } else if (err.status === 409 && err.details && typeof err.details === "object" && "fields" in err.details) {
    for (const f of (err.details as { fields: string[] }).fields) {
      if (known(f)) out[f] = f === "email" ? "Someone already uses this email" : f === "phone" ? "Someone already uses this number" : err.message;
    }
  }
  if (!Object.keys(out).length) out.form = err.message;
  return out;
}

// ───────────────────────── Deactivate ─────────────────────────

function DeactivateDialog({ employee, onClose, onDone }: { employee: EmployeeRow | null; onClose: () => void; onDone: (e: EmployeeRow) => void }) {
  const [working, setWorking] = useState(false);

  async function confirm() {
    if (!employee) return;
    setWorking(true);
    try {
      await api(`/api/users/${employee.id}`, { method: "DELETE" }); // soft delete: sets isActive=false
      onDone(employee);
    } catch (err) {
      showToast(errorMessage(err));
    } finally {
      setWorking(false);
    }
  }

  return (
    <Dialog open={employee !== null} onOpenChange={(o) => !o && !working && onClose()}>
      <DialogContent>
        <DialogTitle>Deactivate {employee ? fullName(employee) : ""}?</DialogTitle>
        <DialogDescription>
          They&apos;ll be signed out right away and won&apos;t be able to sign in or order. Their order history is kept, and you can
          reactivate them at any time.
        </DialogDescription>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={working}
            className="h-11 rounded-lg border border-line px-5 text-sm font-medium text-ink transition hover:bg-surface"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void confirm()}
            disabled={working}
            className="h-11 rounded-lg bg-sale px-5 text-sm font-semibold text-white transition hover:bg-sale/90 disabled:opacity-60"
          >
            {working ? "Deactivating…" : "Deactivate"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
