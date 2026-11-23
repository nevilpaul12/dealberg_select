// /api/users                         SUPER_ADMIN (all users) · ORG_ADMIN (own org only)
//   GET  — list   ?q=rahul&orgId=1&role=EMPLOYEE&isActive=true&page=1&limit=20
//   POST — create { firstName, lastName?, email, phone (required), role?, orgId?, ... }
import type { Prisma } from "@/generated/prisma/client";
import { requireRole } from "@/server/auth/guards";
import { prisma } from "@/server/db";
import { created, ok, paginate, parseBody, parseQuery, route } from "@/server/http";
import { createUserByAdmin, userScope, userSelect } from "@/server/services/user";
import { adminCreateUserSchema, listUsersQuery } from "@/server/validators/user";

export const GET = route(async (req) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  const { q, orgId, role, isActive, ...page } = parseQuery(req, listUsersQuery);
  const where: Prisma.UserWhereInput = {
    ...(orgId && { orgId }),
    ...(role && { role }),
    ...(isActive !== undefined && { isActive }),
    ...(q && {
      OR: ["firstName", "lastName", "email", "phone"].map((field) => ({ [field]: { contains: q, mode: "insensitive" } })),
    }),
    ...userScope(actor), // LAST, so an ORG_ADMIN's ?orgId=<other org> can't override their scope
  };
  const { skip, take, meta } = paginate(page);
  const [users, total] = await Promise.all([
    prisma.user.findMany({ where, select: userSelect, orderBy: [{ firstName: "asc" }, { id: "asc" }], skip, take }),
    prisma.user.count({ where }),
  ]);
  return ok(users, meta(total));
});

export const POST = route(async (req) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  const input = await parseBody(req, adminCreateUserSchema); // phone is mandatory here
  return created(await createUserByAdmin(actor, input));
});
