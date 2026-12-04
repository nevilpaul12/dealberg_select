// GET /api/reports/transactions?type=CASHBACK&page=1 — the company's transaction log, newest first.
// ORG_ADMIN (own company) · SUPER_ADMIN (&orgId= required).
import { requireRole } from "@/server/auth/guards";
import { ok, parseQuery, route } from "@/server/http";
import { listTransactions } from "@/server/services/finance";
import { transactionsQuery } from "@/server/validators/finance";

export const GET = route(async (req) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  const { rows, meta } = await listTransactions(actor, parseQuery(req, transactionsQuery));
  return ok(rows, meta);
});
