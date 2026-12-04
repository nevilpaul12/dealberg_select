// GET /api/challenges/metrics?days=30 — how often the 2-hour promise was kept.      SUPER_ADMIN
import { z } from "zod";

import { requireRole } from "@/server/auth/guards";
import { ok, parseQuery, route } from "@/server/http";
import { challengeMetrics } from "@/server/services/challenge";

const query = z.object({ days: z.coerce.number().int().min(1).max(365).default(30) });

export const GET = route(async (req) => {
  await requireRole("SUPER_ADMIN");
  return ok(await challengeMetrics(parseQuery(req, query).days));
});
