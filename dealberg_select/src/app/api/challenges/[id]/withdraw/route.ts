// POST /api/challenges/:id/withdraw — the employee takes back their own open challenge.
import { requireUser } from "@/server/auth/guards";
import { ok, parseId, route } from "@/server/http";
import { withdrawChallenge } from "@/server/services/challenge";

export const POST = route(async (_req, ctx: RouteContext<"/api/challenges/[id]/withdraw">) => {
  const user = await requireUser();
  return ok(await withdrawChallenge(user, parseId((await ctx.params).id, "Challenge")));
});
