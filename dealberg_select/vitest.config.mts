import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

const path = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": path("./src"),
      // "server-only" throws when imported outside a Next.js server build; tests run in plain Node.
      "server-only": path("./node_modules/server-only/empty.js"),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // Dummy secret for tests only. The real one comes from .env.
    env: { JWT_SECRET: "test-secret-that-is-at-least-32-characters" },
  },
});
