// Prisma CLI configuration (Prisma 7+). The CLI does not read .env on its own,
// so dotenv loads it here. The Next.js app loads .env itself at runtime.
import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
