// /api/organizations/:id
//   GET    — details with domains, address, counts   SUPER_ADMIN, or ORG_ADMIN of this org
//   PATCH  — edit fields / primaryDomainId / address SUPER_ADMIN
//   DELETE — only if it has no users (else suspend)  SUPER_ADMIN
import { requireRole } from "@/server/auth/guards";
import { prisma } from "@/server/db";
import { notFound, ok, parseBody, parseId, route } from "@/server/http";
import { assertCanViewOrg, deleteOrganization, orgDetailInclude, updateOrganization } from "@/server/services/organization";
import { updateOrganizationSchema } from "@/server/validators/organization";

type Ctx = RouteContext<"/api/organizations/[id]">;

export const GET = route(async (_req, ctx: Ctx) => {
  const user = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  const id = parseId((await ctx.params).id, "Organization");
  assertCanViewOrg(user, id);
  const org = await prisma.organization.findUnique({ where: { id }, include: orgDetailInclude });
  if (!org) throw notFound("Organization");
  return ok(org);
});

export const PATCH = route(async (req, ctx: Ctx) => {
  await requireRole("SUPER_ADMIN");
  const id = parseId((await ctx.params).id, "Organization");
  const input = await parseBody(req, updateOrganizationSchema);
  return ok(await updateOrganization(id, input));
});

export const DELETE = route(async (_req, ctx: Ctx) => {
  await requireRole("SUPER_ADMIN");
  const id = parseId((await ctx.params).id, "Organization");
  await deleteOrganization(id);
  return ok({ deleted: true });
});
