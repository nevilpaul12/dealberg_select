// POST /api/teams/:id/members { userIds: ["1", "2"] } — add up to 200 people at once.
// SUPER_ADMIN (any team) · ORG_ADMIN (own org's teams).
import { requireRole } from "@/server/auth/guards";
import { ok, parseBody, parseId, route } from "@/server/http";
import { addTeamMembers } from "@/server/services/team";
import { addTeamMembersSchema } from "@/server/validators/team";

type Ctx = RouteContext<"/api/teams/[id]/members">;

export const POST = route(async (req, ctx: Ctx) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  const id = parseId((await ctx.params).id, "Team");
  return ok(await addTeamMembers(actor, id, await parseBody(req, addTeamMembersSchema)));
});
