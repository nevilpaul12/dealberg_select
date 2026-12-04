// /api/teams/:id                     SUPER_ADMIN (any) · ORG_ADMIN (own org; others are 404)
//   GET    — one team with its member count (its people: GET /api/users?teamId=:id)
//   PATCH  — rename { name }
//   DELETE — delete the team; its people stay in the organization
import { requireRole } from "@/server/auth/guards";
import { ok, parseBody, parseId, route } from "@/server/http";
import { deleteTeam, getTeam, renameTeam } from "@/server/services/team";
import { updateTeamSchema } from "@/server/validators/team";

type Ctx = RouteContext<"/api/teams/[id]">;

export const GET = route(async (_req, ctx: Ctx) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  return ok(await getTeam(actor, parseId((await ctx.params).id, "Team")));
});

export const PATCH = route(async (req, ctx: Ctx) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  const id = parseId((await ctx.params).id, "Team");
  return ok(await renameTeam(actor, id, await parseBody(req, updateTeamSchema)));
});

export const DELETE = route(async (_req, ctx: Ctx) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  return ok(await deleteTeam(actor, parseId((await ctx.params).id, "Team")));
});
