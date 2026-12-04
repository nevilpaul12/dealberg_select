// /organisation/teams — an ORG_ADMIN groups their people into teams (Tech, Finance…).
// Server Component: checks who you are and loads the teams; <TeamsView> handles the buttons.
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { NoAccess, OrgShell } from "@/components/organisation/OrgShell";
import { TeamsView } from "@/components/organisation/TeamsView";
import { getCurrentUser } from "@/server/auth/guards";
import { listTeams } from "@/server/services/team";

export const metadata: Metadata = { title: "Teams — My organisation — DealBerg Select" };

export default async function TeamsPage() {
  const me = await getCurrentUser();
  if (!me) redirect("/?login=1&next=/organisation/teams");
  if (me.role !== "ORG_ADMIN" || !me.organization) return <NoAccess />;

  const teams = await listTeams(me);

  return (
    <OrgShell org={me.organization} active="teams">
      <TeamsView teams={teams.map((t) => ({ id: t.id.toString(), name: t.name, memberCount: t.memberCount }))} />
    </OrgShell>
  );
}
