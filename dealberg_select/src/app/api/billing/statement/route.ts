// GET /api/billing/statement?month=2026-12 — what the company owes DealBerg for that month.
// ORG_ADMIN (own company) · SUPER_ADMIN (&orgId= required). Not a tax invoice.
import { requireRole } from "@/server/auth/guards";
import { ok, parseQuery, route } from "@/server/http";
import { getStatement } from "@/server/services/finance";
import { statementQuery } from "@/server/validators/finance";

export const GET = route(async (req) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  return ok(await getStatement(actor, parseQuery(req, statementQuery)));
});
