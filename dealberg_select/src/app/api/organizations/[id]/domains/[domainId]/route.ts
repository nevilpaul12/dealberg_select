// DELETE /api/organizations/:id/domains/:domainId      SUPER_ADMIN
// Stops NEW sign-ups from that domain. Existing users keep their accounts.
// The primary domain can't be removed (make another one primary first).
import { requireRole } from "@/server/auth/guards";
import { ok, parseId, route } from "@/server/http";
import { removeDomain } from "@/server/services/organization";

export const DELETE = route(async (_req, ctx: RouteContext<"/api/organizations/[id]/domains/[domainId]">) => {
  await requireRole("SUPER_ADMIN");
  const params = await ctx.params;
  await removeDomain(parseId(params.id, "Organization"), parseId(params.domainId, "Domain"));
  return ok({ deleted: true });
});
