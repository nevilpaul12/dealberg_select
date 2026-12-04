"use client";

// The interactive half of /organisation/teams: create, rename and delete teams.
// Every change goes through /api/teams (which re-checks every rule), then router.refresh()
// re-runs the Server Component so the list on screen is the server's.

import { ChevronRight, Pencil, Plus, Trash2, UsersRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { IconButton } from "@/components/organisation/EmployeesView";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FieldError, fieldClass, labelClass, primaryButtonClass } from "@/components/ui/form-styles";
import { api, errorMessage } from "@/lib/api";
import { showToast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export type TeamRow = { id: string; name: string; memberCount: number };

export const peopleCount = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;

export function TeamsView({ teams }: { teams: TeamRow[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<TeamRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<TeamRow | null>(null);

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
          <h2 className="font-heading text-3xl font-extrabold leading-tight text-ink [font-stretch:118%]">Teams</h2>
          <p className="mt-1 text-sm text-ink/70">Group your people, for example Tech or Finance. One person can be in several teams.</p>
        </div>
        <button
          type="button"
          onClick={() => setEditing("new")}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brand px-5 text-sm font-medium text-white transition hover:bg-brand-deep"
        >
          <Plus className="size-4" /> Create team
        </button>
      </div>

      <div className="mt-8 overflow-hidden rounded-2xl border border-line">
        {teams.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <UsersRound className="mx-auto size-8 text-ink/70" />
            <p className="mt-3 font-medium text-ink">No teams yet</p>
            <p className="mt-1 text-sm text-ink/70">Create your first team, then add people to it.</p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {teams.map((t) => (
              <li key={t.id} className="flex items-center gap-2 pr-3 transition-colors hover:bg-surface/60">
                <Link href={`/organisation/teams/${t.id}`} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-4">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
                    <UsersRound className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink">{t.name}</span>
                    <span className="block text-xs text-ink/70">{peopleCount(t.memberCount)}</span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-ink/70" aria-hidden />
                </Link>
                <IconButton label={`Rename ${t.name}`} onClick={() => setEditing(t)}>
                  <Pencil className="size-4" />
                </IconButton>
                <IconButton label={`Delete ${t.name}`} onClick={() => setDeleting(t)} danger>
                  <Trash2 className="size-4" />
                </IconButton>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* key= remounts the form for each team, so it never shows the previous team's name. */}
      <TeamFormDialog
        key={editing === "new" ? "new" : (editing?.id ?? "closed")}
        open={editing !== null}
        team={editing === "new" ? null : editing}
        onClose={() => setEditing(null)}
        onSaved={done}
      />
      <DeleteTeamDialog team={deleting} onClose={() => setDeleting(null)} onDone={done} />
    </div>
  );
}

function TeamFormDialog({ open, team, onClose, onSaved }: { open: boolean; team: TeamRow | null; onClose: () => void; onSaved: (message: string) => void }) {
  const [name, setName] = useState(team?.name ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Team name is required");
    setSaving(true);
    try {
      if (team) await api(`/api/teams/${team.id}`, { method: "PATCH", body: { name } });
      else await api("/api/teams", { method: "POST", body: { name } });
      onSaved(team ? "Team renamed" : "Team created");
    } catch (err) {
      setError(errorMessage(err)); // e.g. "A team with this name already exists"
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle>{team ? "Rename team" : "Create team"}</DialogTitle>
        <DialogDescription>{team ? "Its people stay the same." : "You can add people once it's created."}</DialogDescription>
        <form onSubmit={submit} noValidate className="mt-6">
          <label htmlFor="team-name" className={labelClass}>
            Team name
          </label>
          <input
            id="team-name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            maxLength={100}
            autoComplete="off"
            autoFocus
            placeholder="e.g. Finance"
            aria-invalid={!!error || undefined}
            aria-describedby={error ? "team-name-error" : undefined}
            className={fieldClass}
          />
          <FieldError id="team-name-error">{error}</FieldError>
          <button type="submit" disabled={saving} className={cn(primaryButtonClass, "mt-5")}>
            {saving ? "Saving…" : team ? "Save" : "Create team"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteTeamDialog({ team, onClose, onDone }: { team: TeamRow | null; onClose: () => void; onDone: (message: string) => void }) {
  const [working, setWorking] = useState(false);

  async function confirm() {
    if (!team) return;
    setWorking(true);
    try {
      await api(`/api/teams/${team.id}`, { method: "DELETE" });
      onDone("Team deleted");
    } catch (err) {
      showToast(errorMessage(err));
    } finally {
      setWorking(false);
    }
  }

  return (
    <Dialog open={team !== null} onOpenChange={(o) => !o && !working && onClose()}>
      <DialogContent>
        <DialogTitle>Delete {team?.name}?</DialogTitle>
        <DialogDescription>
          This can&apos;t be undone. {team && team.memberCount > 0 ? `${peopleCount(team.memberCount)} will leave the team, but stay in your organisation.` : "The team is empty."}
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
            {working ? "Deleting…" : "Delete team"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
