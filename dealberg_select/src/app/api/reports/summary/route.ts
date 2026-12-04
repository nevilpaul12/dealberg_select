// GET /api/reports/summary?from=2026-10&to=2026-12 — totals per employee and team.
// ORG_ADMIN (own company) · SUPER_ADMIN (&orgId= required).
import { requireRole } from "@/server/auth/guards";
import { ok, parseQuery, route } from "@/server/http";
import { getReport } from "@/server/services/finance";
import { reportQuery } from "@/server/validators/finance";

export const GET = route(async (req) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  return ok(await getReport(actor, parseQuery(req, reportQuery)));
});
