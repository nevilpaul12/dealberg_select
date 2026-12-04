// /api/organizations                                  SUPER_ADMIN only
//   GET  — list   ?q=ibm&status=ACTIVE&size=ENTERPRISE&category=TECHNOLOGY&page=1&limit=20
//   POST — create { name, email, domains: [...], size?, category?, gstin?, logoUrl?, address? }
//          Always created ACTIVE. `email` (on one of the domains) also becomes the org's first ORG_ADMIN.
import type { Prisma } from "@/generated/prisma/client";
import { requireRole } from "@/server/auth/guards";
import { prisma } from "@/server/db";
import { created, ok, paginate, parseBody, parseQuery, route } from "@/server/http";
import { emptyOrderCounts, orderCountsBy } from "@/server/services/order-stats";
import { createOrganization } from "@/server/services/organization";
import { createOrganizationSchema, listOrganizationsQuery } from "@/server/validators/organization";

export const GET = route(async (req) => {
  await requireRole("SUPER_ADMIN");
  const { q, status, size, category, ...page } = parseQuery(req, listOrganizationsQuery);
  const where: Prisma.OrganizationWhereInput = {
    ...(status && { status }),
    ...(size && { size }),
    ...(category && { category }),
    // Match on the org name OR any of its domains ("ibm" finds IBM via ibm.com too).
    ...(q && { OR: [{ name: { contains: q, mode: "insensitive" } }, { domains: { some: { domain: { contains: q.toLowerCase() } } } }] }),
  };
  const { skip, take, meta } = paginate(page);
  const [orgs, total] = await Promise.all([
    prisma.organization.findMany({
      where,
      orderBy: { name: "asc" },
      skip,
      take,
      include: { primaryDomain: { select: { id: true, domain: true } }, _count: { select: { users: { where: { isActive: true } } } } },
    }),
    prisma.organization.count({ where }),
  ]);
  // Orders placed / shipped / delivered by each org's people, in one GROUP BY for the page.
  const counts = await orderCountsBy("orgId", orgs.map((o) => o.id));
  return ok(orgs.map((o) => ({ ...o, orderCounts: counts.get(o.id) ?? emptyOrderCounts() })), meta(total));
});

export const POST = route(async (req) => {
  await requireRole("SUPER_ADMIN");
  const input = await parseBody(req, createOrganizationSchema);
  return created(await createOrganization(input));
});
