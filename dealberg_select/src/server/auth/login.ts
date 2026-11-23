// Who is allowed to sign in. Checked when a code is requested AND again when it's verified
// (an org could be suspended in the 10 minutes between the two).
import "server-only";

import { prisma } from "@/server/db";
import { AppError } from "@/server/http";

const domainOf = (email: string) => email.split("@")[1] ?? "";

export type LoginTarget =
  | { kind: "existing"; user: { id: bigint; role: string } }
  | { kind: "new"; orgId: bigint };

export async function resolveLoginTarget(email: string): Promise<LoginTarget> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, role: true, isActive: true, organization: { select: { status: true } } },
  });

  if (user) {
    if (!user.isActive) throw new AppError(403, "ACCOUNT_DISABLED", "This account has been disabled. Contact your administrator.");
    // SUPER_ADMIN (DealBerg staff) has no organization; everyone else needs an ACTIVE one.
    if (user.role !== "SUPER_ADMIN" && user.organization?.status !== "ACTIVE") {
      throw new AppError(403, "ORG_INACTIVE", "Your organization's access is not active.");
    }
    return { kind: "existing", user };
  }

  // New person: their email domain must belong to an ACTIVE partner organization.
  const domain = await prisma.orgDomain.findUnique({
    where: { domain: domainOf(email) },
    select: { organization: { select: { id: true, status: true } } },
  });
  if (!domain) throw new AppError(403, "NOT_A_MEMBER", "DealBerg Select is available to employees of partner organizations. Use your work email.");
  if (domain.organization.status !== "ACTIVE") throw new AppError(403, "ORG_INACTIVE", "Your organization's access is not active yet.");
  return { kind: "new", orgId: domain.organization.id };
}
