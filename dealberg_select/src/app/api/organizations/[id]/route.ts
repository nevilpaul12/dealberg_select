// /api/organizations/:id
//   GET    — details with domains, address, counts   SUPER_ADMIN, or ORG_ADMIN of this org
//   PATCH  — edit fields / primaryDomainId / address SUPER_ADMIN (anything)
//            name, size, category, email, logo, address  ORG_ADMIN of this org (profile only)
//   DELETE — only if its people have no orders (else make it INACTIVE); removes its users too  SUPER_ADMIN
import { requireRole } from "@/server/auth/guards";
import { prisma } from "@/server/db";
import { notFound, ok, parseBody, parseId, route } from "@/server/http";
import { orderCounts } from "@/server/services/order-stats";
import { assertCanViewOrg, deleteOrganization, orgDetailInclude, updateOrganization } from "@/server/services/organization";
import { orgAdminUpdateOrganizationSchema, updateOrganizationSchema } from "@/server/validators/organization";

type Ctx = RouteContext<"/api/organizations/[id]">;

export const GET = route(async (_req, ctx: Ctx) => {
  const user = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  const id = parseId((await ctx.params).id, "Organization");
  assertCanViewOrg(user, id);
  const org = await prisma.organization.findUnique({ where: { id }, include: orgDetailInclude });
  if (!org) throw notFound("Organization");
  // DealBerg staff also see how many orders its people placed, and where those orders are now.
  return ok(user.role === "SUPER_ADMIN" ? { ...org, orderCounts: await orderCounts({ orgId: id }) } : org);
});

export const PATCH = route(async (req, ctx: Ctx) => {
  const user = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  const id = parseId((await ctx.params).id, "Organization");
  assertCanViewOrg(user, id); // an ORG_ADMIN of another org gets 404
  // Same endpoint, different allow-list: the role decides which fields may be sent.
  const schema = user.role === "SUPER_ADMIN" ? updateOrganizationSchema : orgAdminUpdateOrganizationSchema;
  const input = await parseBody(req, schema);
  return ok(await updateOrganization(id, input));
});

export const DELETE = route(async (_req, ctx: Ctx) => {
  await requireRole("SUPER_ADMIN");
  const id = parseId((await ctx.params).id, "Organization");
  await deleteOrganization(id);
  return ok({ deleted: true });
});
