// /api/teams                         SUPER_ADMIN (all orgs) · ORG_ADMIN (own org only)
//   GET  — list with member counts   ?orgId=1 (SUPER_ADMIN)
//   POST — create { name, orgId? }   orgId is required for SUPER_ADMIN
import { requireRole } from "@/server/auth/guards";
import { created, ok, parseBody, parseQuery, route } from "@/server/http";
import { createTeam, listTeams } from "@/server/services/team";
import { createTeamSchema, listTeamsQuery } from "@/server/validators/team";

export const GET = route(async (req) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  return ok(await listTeams(actor, parseQuery(req, listTeamsQuery)));
});

export const POST = route(async (req) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  return created(await createTeam(actor, await parseBody(req, createTeamSchema)));
});
