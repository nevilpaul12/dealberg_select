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
 * The approval workflow as a state machine: which status can move to which.
 * Writing it as data (not scattered if-statements) makes the rules easy to read and change.
 */
const STATUS_TRANSITIONS: Record<OrgStatus, OrgStatus[]> = {
  PENDING: ["ACTIVE", "REJECTED"], // approve or reject an application
  ACTIVE: ["SUSPENDED"], // pause access (e.g. unpaid invoices)
  SUSPENDED: ["ACTIVE"], // restore access
  REJECTED: ["PENDING"], // re-open an application
};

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

export async function createOrganization(input: z.output<typeof createOrganizationSchema>) {
  const { domains, address, ...fields } = input;

  const taken = await prisma.orgDomain.findMany({ where: { domain: { in: domains } }, select: { domain: true } });
  if (taken.length) throw conflict("These domains already belong to another organization", { domains: taken.map((d) => d.domain) });

  // Interactive transaction: several dependent writes that must all succeed or all roll back.
  // `tx` is a Prisma client bound to the transaction — use it (not `prisma`) inside.
  return prisma.$transaction(async (tx) => {
    const org = await tx.organization.create({
      data: {
        ...fields,
        domains: { create: domains.map((domain) => ({ domain })) },
        ...(address && { address: { create: address } }),
      },
      include: { domains: { orderBy: { id: "asc" } } },
    });
    return tx.organization.update({
      where: { id: org.id },
      data: { domainId: org.domains[0].id },
      include: orgDetailInclude,
    });
  });
}

export async function updateOrganization(id: bigint, input: z.output<typeof updateOrganizationSchema>) {
  const { primaryDomainId, address, ...fields } = input;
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
 * Hard delete is only for mistakes (an org created by accident). An org that has
 * users has history — suspend it instead.
 */
export async function deleteOrganization(id: bigint) {
  const org = await prisma.organization.findUnique({ where: { id }, include: { _count: { select: { users: true } } } });
  if (!org) throw notFound("Organization");
  if (org._count.users) throw conflict("This organization has users. Suspend it instead of deleting.", { users: org._count.users });

  await prisma.$transaction(async (tx) => {
    await tx.organization.update({ where: { id }, data: { domainId: null } }); // break the domain_id ↔ org_id loop first
    await tx.organization.delete({ where: { id } }); // domains and exclusive products cascade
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
