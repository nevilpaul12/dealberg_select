// /api/users/:id                     SUPER_ADMIN (any) · ORG_ADMIN (own org; others are 404)
//   GET    — one user (SUPER_ADMIN also gets orderCounts: placed / shipped / delivered / byStatus)
//   PATCH  — edit profile / role / org / isActive (phone can be changed, never cleared)
//   DELETE — soft delete (isActive=false). You can't deactivate yourself.
import { requireRole } from "@/server/auth/guards";
import { ok, parseBody, parseId, route } from "@/server/http";
import { orderCounts } from "@/server/services/order-stats";
import { deactivateUser, findUserForAdmin, updateUserByAdmin } from "@/server/services/user";
import { adminUpdateUserSchema } from "@/server/validators/user";

type Ctx = RouteContext<"/api/users/[id]">;

export const GET = route(async (_req, ctx: Ctx) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  const user = await findUserForAdmin(actor, parseId((await ctx.params).id, "User"));
  return ok(actor.role === "SUPER_ADMIN" ? { ...user, orderCounts: await orderCounts({ userId: user.id }) } : user);
});

export const PATCH = route(async (req, ctx: Ctx) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  const id = parseId((await ctx.params).id, "User");
  const input = await parseBody(req, adminUpdateUserSchema);
  return ok(await updateUserByAdmin(actor, id, input));
});

export const DELETE = route(async (_req, ctx: Ctx) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  return ok(await deactivateUser(actor, parseId((await ctx.params).id, "User")));
});
