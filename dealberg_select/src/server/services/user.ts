// What a user looks like when sent to the client.
// Using an explicit `select` (an allow-list) rather than returning the raw row means a
// sensitive column added to `users` later can't leak through the API by accident.
import "server-only";

import type { Prisma } from "@/generated/prisma/client";

export const userSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
  adminAccess: true,
  gender: true,
  dob: true,
  joiningDate: true,
  profilePic: true,
  isActive: true,
  createdAt: true,
  organization: { select: { id: true, name: true, logoUrl: true } },
} satisfies Prisma.UserSelect;

export type UserDto = Prisma.UserGetPayload<{ select: typeof userSelect }>;

// ───────────────────── Admin user management ─────────────────────
//
// Who can do what:
//   SUPER_ADMIN → any user, any org, any role.
//   ORG_ADMIN   → only users in their own org; can grant EMPLOYEE or ORG_ADMIN, never SUPER_ADMIN.
// Out-of-scope users answer 404 (not 403) so an ORG_ADMIN can't probe other orgs' user ids.

import type { z } from "zod";

import type { UserRole } from "@/generated/prisma/enums";
import type { AuthUser } from "@/server/auth/guards";
import { prisma } from "@/server/db";
import { badRequest, forbidden, notFound, paginate } from "@/server/http";
import type { adminCreateUserSchema, adminUpdateUserSchema, listUsersQuery } from "@/server/validators/user";

import { emptyOrderCounts, orderCountsBy } from "./order-stats";

export function actorOrgId(actor: AuthUser) {
  if (!actor.organization) throw forbidden();
  return actor.organization.id;
}

/** Prisma `where` that limits queries to the users this admin may see. */
export function userScope(actor: AuthUser): Prisma.UserWhereInput {
  return actor.role === "SUPER_ADMIN" ? {} : { orgId: actorOrgId(actor) };
}

/**
 * One page of the users this admin may see. Shared by GET /api/users and the
 * /organisation/employees page, so both apply exactly the same filters and scope.
 */
export async function listUsers(actor: AuthUser, query: z.output<typeof listUsersQuery>) {
  const { q, orgId, role, adminAccess, isActive, teamId, notInTeamId, ...page } = query;
  const where: Prisma.UserWhereInput = {
    ...(orgId && { orgId }),
    ...(role && { role }),
    ...(adminAccess && { role: "SUPER_ADMIN", adminAccess }),
    ...(isActive !== undefined && { isActive }),
    ...((teamId || notInTeamId) && {
      teams: { ...(teamId && { some: { teamId } }), ...(notInTeamId && { none: { teamId: notInTeamId } }) },
    }),
    ...(q && {
      OR: (["firstName", "lastName", "email", "phone"] as const).map((field) => ({ [field]: { contains: q, mode: "insensitive" } })),
    }),
    ...userScope(actor), // LAST, so an ORG_ADMIN's ?orgId=<other org> can't override their scope
  };
  const { skip, take, meta } = paginate(page);
  const [users, total] = await Promise.all([
    prisma.user.findMany({ where, select: userSelect, orderBy: [{ firstName: "asc" }, { id: "asc" }], skip, take }),
    prisma.user.count({ where }),
  ]);
  // DealBerg staff see how many orders each person placed, shipped and delivered.
  if (actor.role !== "SUPER_ADMIN") return { users, meta: meta(total) };
  const counts = await orderCountsBy("userId", users.map((u) => u.id));
  return { users: users.map((u) => ({ ...u, orderCounts: counts.get(u.id) ?? emptyOrderCounts() })), meta: meta(total) };
}

export async function findUserForAdmin(actor: AuthUser, id: bigint) {
  const user = await prisma.user.findFirst({ where: { id, ...userScope(actor) }, select: userSelect });
  if (!user) throw notFound("User");
  return user;
}

/**
 * Organization users must have an email on one of their org's domains. Otherwise an
 * ORG_ADMIN could hand store access to any outside address (e.g. a personal gmail).
 */
async function assertOrgAndEmail(orgId: bigint, email: string) {
  const org = await prisma.organization.findUnique({ where: { id: orgId }, select: { domains: { select: { domain: true } } } });
  if (!org) throw badRequest("Organization does not exist");
  const domain = email.split("@")[1];
  if (!org.domains.some((d) => d.domain === domain)) {
    throw badRequest(`Email must use one of the organization's domains: ${org.domains.map((d) => d.domain).join(", ")}`, [{ field: "email", message: "Not an organization email" }]);
  }
}

/** SUPER_ADMIN belongs to no org; every other role must belong to exactly one. */
function resolveOrg(role: UserRole, orgId: bigint | null | undefined): bigint | null {
  if (role === "SUPER_ADMIN") {
    if (orgId) throw badRequest("A SUPER_ADMIN can't belong to an organization", [{ field: "orgId", message: "Must be empty for SUPER_ADMIN" }]);
    return null;
  }
  if (!orgId) throw badRequest("orgId is required for this role", [{ field: "orgId", message: "Required" }]);
  return orgId;
}

export async function createUserByAdmin(actor: AuthUser, input: z.output<typeof adminCreateUserSchema>) {
  const { orgId: requestedOrgId, ...data } = input;
  let orgId: bigint | null;

  if (actor.role === "ORG_ADMIN") {
    if (data.role === "SUPER_ADMIN") throw forbidden("You can't create SUPER_ADMIN users");
    if (data.adminAccess) throw forbidden("You can't set admin console access");
    const own = actorOrgId(actor);
    if (requestedOrgId !== undefined && requestedOrgId !== own) throw forbidden("You can only add users to your own organization");
    orgId = own;
  } else {
    orgId = resolveOrg(data.role, requestedOrgId);
  }

  if (orgId) await assertOrgAndEmail(orgId, data.email);
  return prisma.user.create({ data: { ...data, orgId }, select: userSelect }); // email/phone taken → 409
}

export async function updateUserByAdmin(actor: AuthUser, id: bigint, input: z.output<typeof adminUpdateUserSchema>) {
  const target = await findUserForAdmin(actor, id);
  const targetOrgId = target.organization?.id ?? null;
  const { orgId: requestedOrgId, ...data } = input;

  // Lock-out protection: an admin can't demote or deactivate themselves.
  if (
    target.id === actor.id &&
    ((data.role && data.role !== target.role) || data.isActive === false || (data.adminAccess && data.adminAccess !== target.adminAccess))
  ) {
    throw badRequest("You can't change your own role or access, or deactivate yourself");
  }
  if (actor.role === "ORG_ADMIN") {
    if (data.role === "SUPER_ADMIN") throw forbidden("You can't grant SUPER_ADMIN");
    if (data.adminAccess) throw forbidden("You can't change admin console access");
    if (requestedOrgId !== undefined && requestedOrgId !== targetOrgId) throw forbidden("You can't move users to another organization");
  }

  // Work out the final role + org, then validate that combination.
  const role = data.role ?? target.role;
  const orgId = resolveOrg(role, requestedOrgId !== undefined ? requestedOrgId : role === "SUPER_ADMIN" ? null : targetOrgId);
  if (orgId && orgId !== targetOrgId) await assertOrgAndEmail(orgId, target.email);

  // Leaving an organization means leaving its teams and its catalogs' audiences.
  // Both happen in one transaction: never moved but still in the old ones.
  return prisma.$transaction(async (tx) => {
    if (orgId !== targetOrgId) {
      await tx.teamMember.deleteMany({ where: { userId: id } });
      await tx.catalogAudience.deleteMany({ where: { userId: id } });
    }
    return tx.user.update({ where: { id }, data: { ...data, orgId }, select: userSelect });
  });
}

export async function deactivateUser(actor: AuthUser, id: bigint) {
  const target = await findUserForAdmin(actor, id);
  if (target.id === actor.id) throw badRequest("You can't deactivate yourself");
  return prisma.user.update({ where: { id }, data: { isActive: false }, select: userSelect });
}
