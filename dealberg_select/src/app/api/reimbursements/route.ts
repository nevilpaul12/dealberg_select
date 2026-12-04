// GET /api/reimbursements?status=REQUESTED — BYOD claims.
// Employee: own · ORG_ADMIN: their company's · SUPER_ADMIN: all (read only).
import { requireUser } from "@/server/auth/guards";
import { ok, parseQuery, route } from "@/server/http";
import { listReimbursements } from "@/server/services/reimbursement";
import { listReimbursementsQuery } from "@/server/validators/finance";

export const GET = route(async (req) => {
  const user = await requireUser();
  const { rows, meta } = await listReimbursements(user, parseQuery(req, listReimbursementsQuery));
  return ok(rows, meta);
});
