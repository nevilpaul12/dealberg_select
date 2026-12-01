// Dummy authentication resolver while OTP/JWT auth is commented out.
// Ensures a demo organization and user exist in Postgres so cart, orders, addresses,
// and /organisation work end-to-end, with an in-memory fallback if DB is unavailable.
import "server-only";

import { demoUsers, DUMMY_ORG } from "@/data/users";
import type { UserRole } from "@/generated/prisma/enums";
import { prisma } from "@/server/db";
import { userSelect, type UserDto } from "@/server/services/user";

type DummyProfile = {
  email: string;
  firstName: string;
  lastName: string | null;
  role: UserRole;
};

function profileFor(email: string, firstName?: string, lastName?: string): DummyProfile {
  const normalized = email.trim().toLowerCase();
  const preset = demoUsers.find((u) => u.email === normalized);
  if (preset) {
    return {
      email: preset.email,
      firstName: firstName?.trim() || preset.firstName,
      lastName: lastName?.trim() ?? preset.lastName,
      role: preset.role,
    };
  }

  const localPart = normalized.split("@")[0] || "Demo";
  const derivedFirst = localPart
    .split(/[._-]+/)
    .filter(Boolean)[0]
    ?.replace(/^./, (c) => c.toUpperCase()) ?? "Demo";

  return {
    email: normalized,
    firstName: firstName?.trim() || derivedFirst,
    lastName: lastName?.trim() || "User",
    role: "EMPLOYEE",
  };
}

function fallbackUser(profile: DummyProfile): UserDto {
  return {
    id: BigInt(profile.role === "SUPER_ADMIN" ? 1 : profile.role === "ORG_ADMIN" ? 2 : 3),
    email: profile.email,
    firstName: profile.firstName,
    lastName: profile.lastName,
    phone: null,
    role: profile.role,
    gender: null,
    dob: null,
    joiningDate: null,
    profilePic: null,
    isActive: true,
    createdAt: new Date(),
    organization: profile.role === "SUPER_ADMIN" ? null : { id: BigInt(1), name: DUMMY_ORG.name, logoUrl: null },
  };
}

async function ensureDemoOrgId(): Promise<bigint> {
  const existingDomain = await prisma.orgDomain.findUnique({
    where: { domain: DUMMY_ORG.domain },
    select: { orgId: true, organization: { select: { status: true } } },
  });
  if (existingDomain) {
    if (existingDomain.organization.status !== "ACTIVE") {
      await prisma.organization.update({ where: { id: existingDomain.orgId }, data: { status: "ACTIVE" } });
    }
    return existingDomain.orgId;
  }

  return prisma.$transaction(async (tx) => {
    const org = await tx.organization.create({
      data: { name: DUMMY_ORG.name, category: "TECHNOLOGY", size: "MEDIUM", status: "ACTIVE" },
      select: { id: true },
    });
    const domain = await tx.orgDomain.create({
      data: { orgId: org.id, domain: DUMMY_ORG.domain },
      select: { id: true },
    });
    await tx.organization.update({ where: { id: org.id }, data: { domainId: domain.id } });
    return org.id;
  });
}

export async function resolveDummyUser(email: string, firstName?: string, lastName?: string): Promise<UserDto> {
  const profile = profileFor(email, firstName, lastName);

  try {
    const existing = await prisma.user.findUnique({
      where: { email: profile.email },
      select: { ...userSelect, organization: { select: { ...userSelect.organization.select, status: true } } },
    });

    if (existing) {
      if (!existing.isActive) {
        await prisma.user.update({ where: { id: existing.id }, data: { isActive: true } });
      }
      if (existing.role !== "SUPER_ADMIN" && existing.organization && existing.organization.status !== "ACTIVE") {
        await prisma.organization.update({ where: { id: existing.organization.id }, data: { status: "ACTIVE" } });
      }
      const { organization, ...rest } = existing;
      return {
        ...rest,
        isActive: true,
        organization: organization && { id: organization.id, name: organization.name, logoUrl: organization.logoUrl },
      };
    }

    const orgId = profile.role === "SUPER_ADMIN" ? null : await ensureDemoOrgId();
    return await prisma.user.create({
      data: {
        email: profile.email,
        firstName: profile.firstName,
        lastName: profile.lastName,
        role: profile.role,
        orgId,
        isActive: true,
      },
      select: userSelect,
    });
  } catch {
    return fallbackUser(profile);
  }
}
