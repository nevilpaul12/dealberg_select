// Authorization checks for Route Handlers.
//
//   const user = await requireUser();                       // any signed-in user, else 401
//   const admin = await requireRole("SUPER_ADMIN");          // else 401 / 403
//   const viewer = await getCurrentUser();                   // user or null (public routes)
//
// The cookie only proves WHO the user is (authentication). Every request re-loads the user
// from the database before deciding WHAT they may do (authorization). That's why disabling
// a user or suspending their org takes effect immediately, even though their 7-day JWT
// is still validly signed — a stateless token can't be "revoked" on its own.
import "server-only";

import type { UserRole } from "@/generated/prisma/enums";
import { prisma } from "@/server/db";
import { forbidden, unauthorized } from "@/server/http";
import { userSelect, type UserDto } from "@/server/services/user";

import { readSession } from "./session";

/** The signed-in user. Scope by org with `user.organization?.id` (null for SUPER_ADMIN). */
export type AuthUser = UserDto;

export async function getCurrentUser(): Promise<AuthUser | null> {
  const session = await readSession();
  if (!session || !/^\d+$/.test(session.sub)) return null;

  const user = await prisma.user.findUnique({
    where: { id: BigInt(session.sub) },
    select: { ...userSelect, organization: { select: { ...userSelect.organization.select, status: true } } },
  });
  if (!user || !user.isActive) return null;
  if (user.role !== "SUPER_ADMIN" && user.organization?.status !== "ACTIVE") return null;

  const { organization, ...rest } = user;
  return { ...rest, organization: organization && { id: organization.id, name: organization.name, logoUrl: organization.logoUrl } };
}

export async function requireUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) throw unauthorized();
  return user;
}

export async function requireRole(...roles: UserRole[]): Promise<AuthUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) throw forbidden();
  return user;
}

export const isSuperAdmin = (user: AuthUser | null) => user?.role === "SUPER_ADMIN";
