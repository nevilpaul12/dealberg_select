// Authorization checks for Route Handlers.
// The token only says WHO is asking. Whether they're still allowed in is re-read from the
// database every time, so deactivating a user or an org takes effect on their next request.
import "server-only";

import type { UserRole } from "@/generated/prisma/enums";
import { prisma } from "@/server/db";
import { forbidden, requestInfo, unauthorized } from "@/server/http";
import { userSelect, type UserDto } from "@/server/services/user";

import { readSession } from "./session";

/** The signed-in user. Scope by org with `user.organization?.id` (null for SUPER_ADMIN). */
export type AuthUser = UserDto;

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

export async function requireUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) throw unauthorized();
  assertMayWrite(user);
  return user;
}

const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
/** Writes a VIEW admin may still make: their own profile, and reading a competitor's page. */
const VIEW_ALLOWED = [/^\/api\/me$/, /^\/api\/challenges\/\d+\/read-page$/];

/**
 * A SUPER_ADMIN with VIEW access can look at everything but change nothing. Checked here, for every
 * handler at once, so a new admin endpoint can't forget it.
 */
function assertMayWrite(user: AuthUser) {
  if (user.role !== "SUPER_ADMIN" || user.adminAccess !== "VIEW") return;
  const req = requestInfo();
  if (!req || READ_METHODS.has(req.method) || VIEW_ALLOWED.some((re) => re.test(req.pathname))) return;
  throw forbidden("You have view-only access. Ask a DealBerg admin with full access to make this change.");
}

export async function requireRole(...roles: UserRole[]): Promise<AuthUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) throw forbidden();
  return user;
}

export const isSuperAdmin = (user: AuthUser | null) => user?.role === "SUPER_ADMIN";
