// /organisation/teams/:id — the people in one team.
// The team is loaded through the same scoped service as the API, so another organisation's
// team id is "not found" here too.
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { NoAccess, OrgShell } from "@/components/organisation/OrgShell";
import { TeamMembersView } from "@/components/organisation/TeamMembersView";
import { getCurrentUser } from "@/server/auth/guards";
import { AppError, parseId } from "@/server/http";
import { getTeam } from "@/server/services/team";
import { listUsers } from "@/server/services/user";
import { listUsersQuery } from "@/server/validators/user";

export const metadata: Metadata = { title: "Team — My organisation — DealBerg Select" };

const PAGE_SIZE = 20;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function TeamPage({ params, searchParams }: PageProps<"/organisation/teams/[id]">) {
  const { id } = await params;
  const me = await getCurrentUser();
  if (!me) redirect(`/?login=1&next=${encodeURIComponent(`/organisation/teams/${id}`)}`);
  if (me.role !== "ORG_ADMIN" || !me.organization) return <NoAccess />;

  // The services throw a 404 AppError; pages show Next's not-found page instead.
  const team = await Promise.resolve()
    .then(() => getTeam(me, parseId(id, "Team")))
    .catch((err: unknown) => {
      if (err instanceof AppError && err.status === 404) notFound();
      throw err;
    });

  const sp = await searchParams;
  const parsed = listUsersQuery.safeParse({ q: one(sp.q), page: one(sp.page), limit: PAGE_SIZE });
  const query = { ...(parsed.success ? parsed.data : listUsersQuery.parse({ limit: PAGE_SIZE })), teamId: team.id };
  const { users, meta } = await listUsers(me, query);

  return (
    <OrgShell org={me.organization} active="teams">
      <TeamMembersView
        team={{ id: team.id.toString(), name: team.name, memberCount: team.memberCount }}
        rows={users.map((u) => ({ id: u.id.toString(), firstName: u.firstName, lastName: u.lastName, email: u.email, isActive: u.isActive }))}
        meta={meta}
        q={query.q ?? ""}
      />
    </OrgShell>
  );
}
