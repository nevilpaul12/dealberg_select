// PATCH /api/organizations/:id/status  { "status": "ACTIVE" }      SUPER_ADMIN
// Approve / reject / suspend / restore. Invalid jumps (e.g. REJECTED → ACTIVE) get 409
// with the allowed next statuses. Suspending takes effect on members' very next request.
import { requireRole } from "@/server/auth/guards";
import { ok, parseBody, parseId, route } from "@/server/http";
import { changeOrgStatus } from "@/server/services/organization";
import { changeOrgStatusSchema } from "@/server/validators/organization";

export const PATCH = route(async (req, ctx: RouteContext<"/api/organizations/[id]/status">) => {
  await requireRole("SUPER_ADMIN");
  const id = parseId((await ctx.params).id, "Organization");
  const { status } = await parseBody(req, changeOrgStatusSchema);
  return ok(await changeOrgStatus(id, status));
});
