// POST /api/challenges/:id/review — the pricing team answers.                       SUPER_ADMIN
//   { decision: "APPROVE", price: 43000, validHours?: 48 } or { decision: "REJECT", reason: "..." }
import { requireRole } from "@/server/auth/guards";
import { ok, parseBody, parseId, route } from "@/server/http";
import { reviewChallenge } from "@/server/services/challenge";
import { sendEmailsAfterResponse } from "@/server/services/email";
import { reviewChallengeSchema } from "@/server/validators/challenge";

export const POST = route(async (req, ctx: RouteContext<"/api/challenges/[id]/review">) => {
  const reviewer = await requireRole("SUPER_ADMIN");
  const challenge = await reviewChallenge(reviewer, parseId((await ctx.params).id, "Challenge"), await parseBody(req, reviewChallengeSchema));
  sendEmailsAfterResponse();
  return ok(challenge);
});
