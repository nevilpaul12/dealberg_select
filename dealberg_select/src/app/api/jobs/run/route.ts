// GET /api/jobs/run — background work: warn about price challenges due soon, send queued emails.
// Call it every few minutes from a scheduler (Vercel Cron sends this header by itself):
//   Authorization: Bearer $CRON_SECRET
import { createHash, timingSafeEqual } from "node:crypto";

import { ok, route, unauthorized } from "@/server/http";
import { warnAboutDueChallenges } from "@/server/services/challenge";
import { sendDueEmails } from "@/server/services/email";

const hash = (v: string) => createHash("sha256").update(v).digest();

export const GET = route(async (req) => {
  const secret = process.env.CRON_SECRET;
  // Without a secret the route stays closed, rather than open to everyone.
  if (!secret || !timingSafeEqual(hash(req.headers.get("authorization") ?? ""), hash(`Bearer ${secret}`))) throw unauthorized();
  const challengesDueSoon = await warnAboutDueChallenges();
  return ok({ challengesDueSoon, emails: await sendDueEmails() });
});
