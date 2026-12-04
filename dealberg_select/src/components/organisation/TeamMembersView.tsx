"use client";

// The interactive half of /organisation/teams/:id: search, add and remove people.

import { ArrowLeft, Plus, UserMinus, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { IconButton, SearchBox } from "@/components/organisation/EmployeesView";
import { peopleCount, type TeamRow } from "@/components/organisation/TeamsView";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { primaryButtonClass } from "@/components/ui/form-styles";
import { StatusBadge } from "@/components/ui/status-badge";
import { api, apiRaw, errorMessage, type PageMeta } from "@/lib/api";
import { initials } from "@/lib/auth";
import { showToast } from "@/lib/toast";
import { cn } from "@/lib/utils";

type Person = { id: string; firstName: string; lastName: string | null; email: string; isActive: boolean };

const fullName = (p: Person) => [p.firstName, p.lastName].filter(Boolean).join(" ");
const CANDIDATES_SHOWN = 50;

export function TeamMembersView({ team, rows, meta, q }: { team: TeamRow; rows: Person[]; meta: PageMeta; q: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  function navigate(next: { q: string; page?: number }) {
    const params = new URLSearchParams();
    if (next.q) params.set("q", next.q);
    if (next.page && next.page > 1) params.set("page", String(next.page));
    const qs = params.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  async function remove(p: Person) {
    setBusyId(p.id);
    try {
      await api(`/api/teams/${team.id}/members/${p.id}`, { method: "DELETE" });
      showToast(`${fullName(p)} left ${team.name}`, "info");
      // Removing the only person on the last page would leave it empty: step back a page.
      if (rows.length === 1 && meta.page > 1) navigate({ q, page: meta.page - 1 });
      else startTransition(() => router.refresh());
    } catch (err) {
      showToast(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <Link href="/organisation/teams" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink/70 transition hover:text-ink">
        <ArrowLeft className="size-4" /> All teams
      </Link>
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="truncate font-heading text-3xl font-extrabold leading-tight text-ink [font-stretch:118%]">{team.name}</h2>
          <p className="mt-1 text-sm text-ink/70">{peopleCount(team.memberCount)}</p>
        </div>
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brand px-5 text-sm font-medium text-white transition hover:bg-brand-deep"
        >
          <Plus className="size-4" /> Add people
        </button>
      </div>

      <div className="mt-8 flex">
        <SearchBox initial={q} onSearch={(next) => navigate({ q: next })} />
      </div>

      <div className={cn("mt-6 overflow-hidden rounded-2xl border border-line transition-opacity", isPending && "opacity-60")} aria-busy={isPending}>
        {rows.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Users className="mx-auto size-8 text-ink/70" />
            <p className="mt-3 font-medium text-ink">{q ? "No one in this team matches your search" : "No one in this team yet"}</p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-4 py-3">
                <PersonLabel person={p} />
                {!p.isActive && <StatusBadge tone="muted">Deactivated</StatusBadge>}
                <IconButton label={`Remove ${fullName(p)} from ${team.name}`} disabled={busyId === p.id} onClick={() => void remove(p)} danger>
                  <UserMinus className="size-4" />
                </IconButton>
              </li>
            ))}
          </ul>
        )}
      </div>

      {meta.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-ink/70">
          <p>
            Page {meta.page} of {meta.totalPages} · {peopleCount(meta.total)}
          </p>
          <div className="flex gap-2">
            {(
              [
                ["Previous", meta.page - 1, meta.page <= 1],
                ["Next", meta.page + 1, meta.page >= meta.totalPages],
              ] as const
            ).map(([label, page, disabled]) => (
              <button
                key={label}
                type="button"
                disabled={disabled}
                onClick={() => navigate({ q, page })}
                className="h-9 rounded-lg border border-line px-4 font-medium text-ink transition hover:bg-surface disabled:opacity-40"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      <Dialog open={adding} onOpenChange={(o) => !o && setAdding(false)}>
        <DialogContent className="max-w-lg">
          <DialogTitle>Add people to {team.name}</DialogTitle>
          <DialogDescription>Active people in your organisation who aren&apos;t in this team yet.</DialogDescription>
          {/* Mounted only while open, so every opening starts fresh. */}
          <AddPeople
            team={team}
            onAdded={(count) => {
              setAdding(false);
              showToast(`${peopleCount(count)} added to ${team.name}`, "info");
              startTransition(() => router.refresh());
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PersonLabel({ person }: { person: Person }) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft font-heading text-xs font-bold text-brand">
        {initials(fullName(person))}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium text-ink">{fullName(person)}</span>
        <span className="block truncate text-xs text-ink/70">{person.email}</span>
      </span>
    </span>
  );
}

function AddPeople({ team, onAdded }: { team: TeamRow; onAdded: (count: number) => void }) {
  const [q, setQ] = useState("");
  const [result, setResult] = useState<{ people: Person[]; total: number } | null>(null);
  // Kept across searches, so you can pick someone, search again, and pick another.
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // Typing again cancels the previous request, so an old slow answer can't replace a newer one.
    const ctrl = new AbortController();
    const params = new URLSearchParams({ notInTeamId: team.id, isActive: "true", limit: String(CANDIDATES_SHOWN) });
    if (q) params.set("q", q);
    apiRaw<Person[]>(`/api/users?${params}`, { signal: ctrl.signal })
      .then((r) => {
        setError(null);
        setResult({ people: r.data, total: r.meta?.total ?? r.data.length });
      })
      .catch((err) => {
        if (!ctrl.signal.aborted) setError(errorMessage(err));
      });
    return () => ctrl.abort();
  }, [q, team.id]);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  async function add() {
    setSaving(true);
    try {
      const { added } = await api<{ added: number }>(`/api/teams/${team.id}/members`, { method: "POST", body: { userIds: [...selected] } });
      onAdded(added);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <div className="mt-5">
      <div className="flex">
        <SearchBox initial="" onSearch={setQ} />
      </div>
      <div className="mt-4 max-h-72 overflow-y-auto rounded-xl border border-line">
        {result === null ? (
          <p className="px-4 py-8 text-center text-sm text-ink/70">{error ? "" : "Loading…"}</p>
        ) : result.people.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-ink/70">{q ? "No one matches your search" : "Everyone is already in this team"}</p>
        ) : (
          <ul className="divide-y divide-line">
            {result.people.map((p) => (
              <li key={p.id}>
                <label className="flex cursor-pointer items-center gap-3 px-4 py-2.5 transition hover:bg-surface">
                  <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} className="size-4 accent-brand" />
                  <PersonLabel person={p} />
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>
      {result && result.total > result.people.length && (
        <p className="mt-2 text-xs text-ink/70">
          Showing {result.people.length} of {result.total}. Search to find others.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-sale/10 px-3.5 py-2.5 text-sm font-medium text-sale">
          {error}
        </p>
      )}
      <button type="button" disabled={saving || selected.size === 0} onClick={() => void add()} className={cn(primaryButtonClass, "mt-4")}>
        {saving ? "Adding…" : selected.size ? `Add ${peopleCount(selected.size)}` : "Add people"}
      </button>
    </div>
  );
}
