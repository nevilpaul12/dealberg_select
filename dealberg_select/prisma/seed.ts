// Seeds partner organizations, users and their addresses.
//
// Run:  npm run db:seed          (also runs automatically after `npm run db:reset`)
//
// The product catalogue is NOT seeded: products, categories and brands come live from the
// DealBerg products API (PRODUCTS_URL) — see src/server/catalog.
//
// IDEMPOTENT: every row is looked up by a natural key (user email, org domain...) and updated
// if it exists, created if not. Running the seed twice gives the same result as running it once.
// It never deletes anything, so orders and carts you create while testing survive.
import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";

import { organisations } from "../src/data/organisations";
import { demoUsers } from "../src/data/users";
import { PrismaClient } from "../src/generated/prisma/client";

// The seed runs as a plain Node script (not inside Next.js), so it creates its own
// client instead of importing src/server/db.ts (which is marked server-only).
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

async function seedOrganizations() {
  const ids = new Map<string, bigint>(); // domain → org id
  const all = [
    ...organisations.map((o) => ({ ...o, status: "ACTIVE" as const })),
    // A not-yet-approved org: its employees must NOT be able to sign in (tested in Phase 4).
    { domain: "acme.example", name: "Acme Demo Pvt Ltd", status: "PENDING" as const },
  ];
  for (const o of all) {
    const existing = await prisma.orgDomain.findUnique({ where: { domain: o.domain } });
    const data = { name: o.name, status: o.status, size: "ENTERPRISE" as const, category: "TECHNOLOGY" as const };
    const org = existing
      ? await prisma.organization.update({ where: { id: existing.orgId }, data })
      : await prisma.organization.create({ data: { ...data, domains: { create: { domain: o.domain } } } });
    // Point organizations.domain_id at the domain row (the "primary domain" relation).
    const domain = await prisma.orgDomain.findUniqueOrThrow({ where: { domain: o.domain } });
    await prisma.organization.update({ where: { id: org.id }, data: { domainId: domain.id } });
    ids.set(o.domain, org.id);
  }
  return ids;
}

async function seedUsers(orgIds: Map<string, bigint>) {
  // DealBerg staff: no organization.
  await prisma.user.upsert({
    where: { email: "admin@dealberg.com" },
    update: { role: "SUPER_ADMIN", isActive: true },
    create: { email: "admin@dealberg.com", firstName: "DealBerg", lastName: "Admin", phone: "+919000000000", role: "SUPER_ADMIN" },
  });

  const seenOrg = new Set<string>();
  for (const [i, u] of demoUsers.entries()) {
    const domain = u.email.split("@")[1];
    const [firstName, ...rest] = u.name.split(" ");
    // First demo user of each org is its ORG_ADMIN; the rest are employees.
    const role = seenOrg.has(domain) ? "EMPLOYEE" : "ORG_ADMIN";
    seenOrg.add(domain);
    const phone = `+9190000000${String(i + 1).padStart(2, "0")}`; // fake, but unique and valid-format
    const data = { firstName, lastName: rest.join(" ") || null, orgId: orgIds.get(domain)!, role, phone } as const;

    const user = await prisma.user.upsert({ where: { email: u.email }, update: data, create: { ...data, email: u.email } });

    // One default delivery address each, so checkout can be tested right away.
    const hasAddress = await prisma.address.findFirst({ where: { userId: user.id, isDefault: true } });
    if (hasAddress && !hasAddress.contactName) {
      await prisma.address.update({ where: { id: hasAddress.id }, data: { contactName: u.name, contactPhone: phone } });
    }
    if (!hasAddress) {
      await prisma.address.create({
        data: { userId: user.id, type: "HOME", contactName: u.name, contactPhone: phone, line1: `Flat ${101 + i}, Demo Residency`, line2: "MG Road", city: "Bengaluru", state: "Karnataka", pincode: "560001", isDefault: true },
      });
    }
  }
  return demoUsers.length + 1;
}

async function main() {
  const orgIds = await seedOrganizations();
  const userCount = await seedUsers(orgIds);
  console.log(`✔ Seeded: ${orgIds.size} organizations, ${userCount} users`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
