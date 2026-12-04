// PATCH /api/reimbursements/:id — decide a BYOD claim.     ORG_ADMIN of that company, not on their own claim
//   { status: "APPROVED" } · { status: "REJECTED", note } · { status: "PAID", reference }
import { requireRole } from "@/server/auth/guards";
import { ok, parseBody, parseId, route } from "@/server/http";
import { sendEmailsAfterResponse } from "@/server/services/email";
import { decideReimbursement } from "@/server/services/reimbursement";
import { decideReimbursementSchema } from "@/server/validators/finance";

export const PATCH = route(async (req, ctx: RouteContext<"/api/reimbursements/[id]">) => {
  const actor = await requireRole("ORG_ADMIN");
  const claim = await decideReimbursement(actor, parseId((await ctx.params).id, "Reimbursement"), await parseBody(req, decideReimbursementSchema));
  sendEmailsAfterResponse();
  return ok(claim);
});
