// Business rules for organizations and their email domains.
import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import type { OrgStatus } from "@/generated/prisma/enums";
import type { AuthUser } from "@/server/auth/guards";
import { prisma } from "@/server/db";
import { badRequest, conflict, notFound } from "@/server/http";
import type { createOrganizationSchema, updateOrganizationSchema } from "@/server/validators/organization";
import type { z } from "zod";

/**
 * Which status can move to which. Organizations are created ACTIVE (no approval step), and a
 * super admin can switch them off and on. Written as data so the rule is easy to read and change.
 */
const STATUS_TRANSITIONS: Record<OrgStatus, OrgStatus[]> = {
  ACTIVE: ["INACTIVE"], // switch off: everyone in the org is signed out on their next request
  INACTIVE: ["ACTIVE"], // switch back on
};

/** "priya.sharma@acme.com" → { firstName: "Priya", lastName: "Sharma" }. They can fix it in their profile. */
function nameFromEmail(email: string) {
  const words = (email.split("@")[0] ?? "")
    .split(/[._+-]+/)
    .filter((w) => /[a-z]/i.test(w))
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
  return { firstName: (words[0] ?? "Admin").slice(0, 50), lastName: words.slice(1).join(" ").slice(0, 50) || null };
}

export const orgDetailInclude = {
  primaryDomain: { select: { id: true, domain: true } },
  domains: { select: { id: true, domain: true, createdAt: true }, orderBy: { createdAt: "asc" } },
  address: true,
  _count: { select: { users: { where: { isActive: true } } } },
} satisfies Prisma.OrganizationInclude;

/**
 * SUPER_ADMIN sees every org; ORG_ADMIN sees only their own.
 * Anyone else gets 404 rather than 403, so ids of other orgs can't be probed.
 */
export function assertCanViewOrg(user: AuthUser, orgId: bigint) {
  if (user.role === "SUPER_ADMIN") return;
  if (user.role === "ORG_ADMIN" && user.organization?.id === orgId) return;
  throw notFound("Organization");
}

/**
 * Creates an organization, its email domains and its first ORG_ADMIN, all or nothing.
 *
 *   - status is always ACTIVE: there is no approval step, so its people can sign in right away
 *   - `email` becomes the org's contact email AND an ORG_ADMIN account. That person signs in to
 *     DealBerg Select with a one-time code sent to that email, and lands in "My organisation".
 *     Their name starts as a guess from the email (priya.sharma@ → Priya Sharma); they can edit it.
 *   - anyone else with an email on the org's domains can then sign up as an EMPLOYEE
 */
export async function createOrganization(input: z.output<typeof createOrganizationSchema>) {
  const { domains, address, ...fields } = input;

  const taken = await prisma.orgDomain.findMany({ where: { domain: { in: domains } }, select: { domain: true } });
  if (taken.length) throw conflict("These domains already belong to another organization", { domains: taken.map((d) => d.domain) });

  // Checked up front for a clear message. The unique index on users.email is the real guard (→ 409).
  if (await prisma.user.findUnique({ where: { email: fields.email }, select: { id: true } })) {
    throw conflict("Someone already has an account with this email", [{ field: "email", message: "Already has an account" }]);
  }

  // Interactive transaction: several dependent writes that must all succeed or all roll back.
  // `tx` is a Prisma client bound to the transaction — use it (not `prisma`) inside.
  return prisma.$transaction(async (tx) => {
    const org = await tx.organization.create({
      data: {
        ...fields,
        status: "ACTIVE",
        domains: { create: domains.map((domain) => ({ domain })) },
        ...(address && { address: { create: address } }),
      },
      include: { domains: { orderBy: { id: "asc" } } },
    });
    await tx.user.create({ data: { ...nameFromEmail(fields.email), email: fields.email, role: "ORG_ADMIN", orgId: org.id } });
    return tx.organization.update({
      where: { id: org.id },
      data: { domainId: org.domains[0].id },
      include: orgDetailInclude,
    });
  });
}

export async function updateOrganization(id: bigint, input: z.output<typeof updateOrganizationSchema>) {
  const { primaryDomainId, address, purchaseLimit, cashback, byod, ...fields } = input;
  const org = await prisma.organization.findUnique({ where: { id }, select: { id: true, addressId: true } });
  if (!org) throw notFound("Organization");

  if (primaryDomainId !== undefined) {
    const domain = await prisma.orgDomain.findUnique({ where: { id: primaryDomainId }, select: { orgId: true } });
    if (domain?.orgId !== id) throw badRequest("primaryDomainId must be one of this organization's domains");
  }

  return prisma.organization.update({
    where: { id },
    data: {
      ...fields,
      ...(purchaseLimit !== undefined && { purchaseLimitQty: purchaseLimit?.quantity ?? null, purchaseLimitPeriod: purchaseLimit?.period ?? null }),
      ...(cashback !== undefined && { cashbackPercent: cashback?.percent ?? null, cashbackMax: cashback?.max ?? null }),
      ...(byod && { byodMode: byod.mode, byodValue: "value" in byod ? byod.value : null }),
      // Prisma won't mix raw foreign keys (domainId: 5) with nested relation writes (address: {...})
      // in one update, so the primary domain is set through its relation as well.
      ...(primaryDomainId !== undefined && { primaryDomain: { connect: { id: primaryDomainId } } }),
      // Nested "upsert" through a relation: update the address if linked, otherwise create and link it.
      ...(address && { address: org.addressId ? { update: address } : { create: address } }),
    },
    include: orgDetailInclude,
  });
}

export async function changeOrgStatus(id: bigint, next: OrgStatus) {
  const org = await prisma.organization.findUnique({ where: { id }, select: { status: true } });
  if (!org) throw notFound("Organization");
  if (org.status === next) return prisma.organization.findUniqueOrThrow({ where: { id }, include: orgDetailInclude });
  if (!STATUS_TRANSITIONS[org.status].includes(next)) {
    throw conflict(`Can't change status from ${org.status} to ${next}`, { allowed: STATUS_TRANSITIONS[org.status] });
  }
  return prisma.organization.update({ where: { id }, data: { status: next }, include: orgDetailInclude });
}

/**
 * Hard delete is for mistakes (an org created by accident, e.g. a typo in its domain).
 * Every org has users from the moment it's created (its admin), so the line is drawn at ORDERS:
 * orders are financial records, so an org whose people have ordered can't be deleted. Make it
 * INACTIVE instead, which keeps its history and signs everyone out.
 * Otherwise the org goes, along with its users (and their addresses and carts) and its domains.
 */
export async function deleteOrganization(id: bigint) {
  const org = await prisma.organization.findUnique({ where: { id }, select: { addressId: true } });
  if (!org) throw notFound("Organization");
  const orders = await prisma.order.count({ where: { OR: [{ user: { orgId: id } }, { orgId: id }] } });
  if (orders) throw conflict("This organization's people have placed orders. Make it inactive instead of deleting it.", { orders });

  await prisma.$transaction(async (tx) => {
    const users = { orgId: id };
    await tx.address.deleteMany({ where: { user: users } }); // user addresses only SetNull on delete, so remove them first
    await tx.user.deleteMany({ where: users }); // carts cascade
    await tx.organization.update({ where: { id }, data: { domainId: null } }); // break the domain_id <-> org_id loop first
    await tx.organization.delete({ where: { id } }); // domains cascade
    if (org.addressId) await tx.address.delete({ where: { id: org.addressId } });
  });
}

export async function addDomain(orgId: bigint, domain: string) {
  const org = await prisma.organization.findUnique({ where: { id: orgId }, select: { domainId: true } });
  if (!org) throw notFound("Organization");
  return prisma.$transaction(async (tx) => {
    const row = await tx.orgDomain.create({ data: { orgId, domain } }); // taken → P2002 → 409
    if (!org.domainId) await tx.organization.update({ where: { id: orgId }, data: { domainId: row.id } });
    return row;
  });
}

export async function removeDomain(orgId: bigint, domainId: bigint) {
  const org = await prisma.organization.findUnique({ where: { id: orgId }, select: { domainId: true } });
  const domain = await prisma.orgDomain.findUnique({ where: { id: domainId } });
  if (!org || domain?.orgId !== orgId) throw notFound("Domain");
  if (org.domainId === domainId) {
    throw conflict("This is the primary domain. Make another domain primary first (PATCH the organization's primaryDomainId).");
  }
  await prisma.orgDomain.delete({ where: { id: domainId } });
}
