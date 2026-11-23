// /api/organizations/:id/domains
//   GET  — list domains            SUPER_ADMIN, or ORG_ADMIN of this org
//   POST — add { "domain": "x.com" } SUPER_ADMIN (domain already used anywhere → 409)
// New sign-ups from a domain join this org automatically (see auth/login.ts).
import { requireRole } from "@/server/auth/guards";
import { prisma } from "@/server/db";
import { created, ok, parseBody, parseId, route } from "@/server/http";
import { addDomain, assertCanViewOrg } from "@/server/services/organization";
import { addDomainSchema } from "@/server/validators/organization";

type Ctx = RouteContext<"/api/organizations/[id]/domains">;

export const GET = route(async (_req, ctx: Ctx) => {
  const user = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  const orgId = parseId((await ctx.params).id, "Organization");
  assertCanViewOrg(user, orgId);
  return ok(await prisma.orgDomain.findMany({ where: { orgId }, orderBy: { createdAt: "asc" } }));
});

export const POST = route(async (req, ctx: Ctx) => {
  await requireRole("SUPER_ADMIN");
  const orgId = parseId((await ctx.params).id, "Organization");
  const { domain } = await parseBody(req, addDomainSchema);
  return created(await addDomain(orgId, domain));
});
