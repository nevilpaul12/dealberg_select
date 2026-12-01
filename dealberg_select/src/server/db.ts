// The ONE Prisma client for the whole app.
//
// Why a singleton? Each PrismaClient owns a pool of database connections.
// In development, Next.js hot-reloads modules on every save; without this guard
// each reload would create a new client and you'd soon run out of connections.
// Stashing the client on `globalThis` lets it survive reloads.
import "server-only"; // build error if a Client Component ever imports this file

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@/generated/prisma/client";

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set — copy .env.example to .env");

  // Prisma 7 talks to Postgres through a "driver adapter" wrapping the `pg` library.
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

// After `prisma generate` (e.g. a new migration) hot reload brings in a NEW PrismaClient class,
// but the cached instance still comes from the OLD one and wouldn't know new columns.
// `instanceof` spots that, so the dev server picks up schema changes without a restart.
const cached = globalForPrisma.prisma;
export const prisma = cached instanceof PrismaClient ? cached : createPrismaClient();
if (cached && cached !== prisma) void cached.$disconnect();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
