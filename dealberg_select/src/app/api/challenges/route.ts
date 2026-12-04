// /api/challenges
//   GET  — my challenges, newest first. SUPER_ADMIN: everyone's, most urgent first  ?status=SUBMITTED
//   POST — { productId, quantity?, competitorUrl }   one open challenge per product
import { requireUser } from "@/server/auth/guards";
import { created, ok, parseBody, parseQuery, route } from "@/server/http";
import { createChallenge, listChallenges } from "@/server/services/challenge";
import { sendEmailsAfterResponse } from "@/server/services/email";
import { createChallengeSchema, listChallengesQuery } from "@/server/validators/challenge";

export const GET = route(async (req) => {
  const user = await requireUser();
  const { challenges, meta } = await listChallenges(user, parseQuery(req, listChallengesQuery));
  return ok(challenges, meta);
});

export const POST = route(async (req) => {
  const user = await requireUser();
  const challenge = await createChallenge(user, await parseBody(req, createChallengeSchema));
  sendEmailsAfterResponse();
  return created(challenge);
});
