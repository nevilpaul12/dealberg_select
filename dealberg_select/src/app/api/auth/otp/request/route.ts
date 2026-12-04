// POST /api/auth/otp/request — step 1 of sign-in: check eligibility and send a 6-digit code.
import { issueCode } from "@/server/auth/otp";
import { resolveLoginTarget } from "@/server/auth/login";
import { sendLoginCode } from "@/server/auth/mailer";
import { ok, parseBody, route } from "@/server/http";
import { requestOtpSchema } from "@/server/validators/auth";

export const POST = route(async (req) => {
  const { email } = await parseBody(req, requestOtpSchema);
  const target = await resolveLoginTarget(email);
  const { code, expiresInSeconds } = await issueCode(email);
  await sendLoginCode(email, code);

  return ok({
    email,
    isNewUser: target.kind === "new",
    expiresInSeconds,
    // Convenience for local testing only. NEVER returned in production.
    ...(process.env.NODE_ENV === "development" && { devCode: code }),
  });
});
