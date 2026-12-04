// One-time login codes.
//
// Security rules:
//   - 6 random digits from a cryptographic RNG (crypto.randomInt), not Math.random().
//   - Only an HMAC of the code is stored. A database leak doesn't reveal live codes.
//   - Expires after 10 minutes; max 5 wrong guesses per code (1-in-a-million odds × 5).
//   - Requesting a new code invalidates older ones.
//   - Resend cooldown of 60 s and a cap of 5 codes per email per hour.
import "server-only";

import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

import { prisma } from "@/server/db";
import { badRequest, tooManyRequests } from "@/server/http";

const CODE_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_CODES_PER_HOUR = 5;

/** Binding the email into the hash means a code issued for one email is useless for another. */
function hashCode(email: string, code: string) {
  return createHmac("sha256", process.env.JWT_SECRET!).update(`${email}:${code}`).digest("hex");
}

export async function issueCode(email: string) {
  const now = Date.now();
  // Housekeeping: codes older than a day are useless (expired or used), so prune them here
  // instead of running a separate cron job.
  await prisma.otpCode.deleteMany({ where: { createdAt: { lt: new Date(now - 24 * 60 * 60 * 1000) } } });

  const recent = await prisma.otpCode.findMany({
    where: { email, createdAt: { gt: new Date(now - 60 * 60 * 1000) } },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });

  const last = recent[0];
  if (last && now - last.createdAt.getTime() < RESEND_COOLDOWN_MS) {
    const retryAfterSeconds = Math.ceil((RESEND_COOLDOWN_MS - (now - last.createdAt.getTime())) / 1000);
    throw tooManyRequests(`Please wait ${retryAfterSeconds}s before requesting another code`, { retryAfterSeconds });
  }
  if (recent.length >= MAX_CODES_PER_HOUR) throw tooManyRequests("Too many codes requested. Try again in an hour.");

  // Local development only: a fixed, predictable code (DEV_OTP_CODE, default 123456) so you can
  // sign in without reading the terminal. Never applies when NODE_ENV is "production" or "test".
  const code =
    process.env.NODE_ENV === "development"
      ? (process.env.DEV_OTP_CODE || "123456")
      : randomInt(0, 1_000_000).toString().padStart(6, "0");

  // A transaction: either both statements happen or neither does.
  await prisma.$transaction([
    prisma.otpCode.updateMany({ where: { email, consumedAt: null }, data: { consumedAt: new Date() } }),
    prisma.otpCode.create({ data: { email, codeHash: hashCode(email, code), expiresAt: new Date(now + CODE_TTL_MS) } }),
  ]);

  return { code, expiresInSeconds: CODE_TTL_MS / 1000 };
}

/** Throws a 400/429 if the code is wrong, expired or exhausted; consumes it if right. */
export async function consumeCode(email: string, code: string) {
  const otp = await prisma.otpCode.findFirst({
    where: { email, consumedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!otp) throw badRequest("This code is no longer valid. Request a new one.");

  // Count the guess BEFORE comparing, in ONE statement that only matches while guesses remain.
  // Checking first and counting after would let many simultaneous guesses all pass the check.
  const guess = await prisma.otpCode.updateMany({
    where: { id: otp.id, consumedAt: null, attempts: { lt: MAX_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (guess.count !== 1) throw tooManyRequests("Too many wrong attempts. Request a new code.");

  // timingSafeEqual takes the same time whether the first or last character differs,
  // so an attacker can't guess the hash character by character by measuring response times.
  const expected = Buffer.from(otp.codeHash, "hex");
  const actual = Buffer.from(hashCode(email, code), "hex");
  if (!timingSafeEqual(expected, actual)) {
    const attemptsLeft = Math.max(0, MAX_ATTEMPTS - (otp.attempts + 1));
    throw badRequest(attemptsLeft ? "Incorrect code" : "Incorrect code. Request a new one.", { attemptsLeft });
  }

  // "Consume only if still unconsumed" in ONE statement: if two requests race with the
  // same code, only one sees count === 1. The other loses.
  const { count } = await prisma.otpCode.updateMany({ where: { id: otp.id, consumedAt: null }, data: { consumedAt: new Date() } });
  if (count !== 1) throw badRequest("This code has already been used. Request a new one.");
}
