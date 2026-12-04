// DELETE /api/teams/:id/members/:userId — take one person out of the team.
// SUPER_ADMIN (any team) · ORG_ADMIN (own org's teams).
import { requireRole } from "@/server/auth/guards";
import { ok, parseId, route } from "@/server/http";
import { removeTeamMember } from "@/server/services/team";

type Ctx = RouteContext<"/api/teams/[id]/members/[userId]">;

export const DELETE = route(async (_req, ctx: Ctx) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  const { id, userId } = await ctx.params;
  return ok(await removeTeamMember(actor, parseId(id, "Team"), parseId(userId, "User")));
});
