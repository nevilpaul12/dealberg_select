// Authorization checks for Route Handlers.
// Currently backed by dummy login cookies; dual-token JWT DB checks are commented out below.
import "server-only";

import type { UserRole } from "@/generated/prisma/enums";
import { forbidden, unauthorized } from "@/server/http";
import type { UserDto } from "@/server/services/user";

import { resolveDummyUser } from "./dummy";
import { readDummySessionEmail } from "./session";

/** The signed-in user. Scope by org with `user.organization?.id` (null for SUPER_ADMIN). */
export type AuthUser = UserDto;

export async function getCurrentUser(): Promise<AuthUser | null> {
  const email = await readDummySessionEmail();
  if (!email) return null;
  return resolveDummyUser(email);
}

/*
import { prisma } from "@/server/db";
import { userSelect } from "@/server/services/user";
import { readSession } from "./session";

export async function loadActiveUserById(userId: string): Promise<AuthUser | null> {
  if (!/^\d+$/.test(userId)) return null;

  const user = await prisma.user.findUnique({
    where: { id: BigInt(userId) },
    select: { ...userSelect, organization: { select: { ...userSelect.organization.select, status: true } } },
  });
  if (!user || !user.isActive) return null;
  if (user.role !== "SUPER_ADMIN" && user.organization?.status !== "ACTIVE") return null;

  const { organization, ...rest } = user;
  return { ...rest, organization: organization && { id: organization.id, name: organization.name, logoUrl: organization.logoUrl } };
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const session = await readSession();
  if (!session) return null;
  return loadActiveUserById(session.sub);
}
*/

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
