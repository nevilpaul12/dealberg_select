// Seeds the one account every environment needs: the DealBerg super admin.
//
// Run:  npm run db:seed          (also runs automatically after `npm run db:reset`)
//
// Partner organisations and their users are NOT seeded. A super admin creates organisations
// (POST /api/organizations), and employees join by signing in with their work email, or are
// added by their org admin. The product catalogue isn't seeded either: it comes live from the
// DealBerg products API (PRODUCTS_URL).
//
// IDEMPOTENT: the admin is looked up by email and updated if it exists, created if not.
// Running the seed twice gives the same result as running it once, and it never deletes anything.
import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client";

// The seed runs as a plain Node script (not inside Next.js), so it creates its own
// client instead of importing src/server/db.ts (which is marked server-only).
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const SUPER_ADMIN = { email: "admin@dealberg.com", firstName: "DealBerg", lastName: "Admin", phone: "+919000000000" };

async function main() {
  // DealBerg staff belong to no organisation (org_id stays null).
  await prisma.user.upsert({
    where: { email: SUPER_ADMIN.email },
    update: { role: "SUPER_ADMIN", isActive: true, orgId: null },
    create: { ...SUPER_ADMIN, role: "SUPER_ADMIN" },
  });
  console.log(`✔ Seeded: super admin ${SUPER_ADMIN.email}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
