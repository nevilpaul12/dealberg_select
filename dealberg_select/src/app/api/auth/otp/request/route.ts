// POST /api/auth/otp/request — real OTP issuance/emailing is commented out while using dummy logins.
import { ok, parseBody, route } from "@/server/http";
import { requestOtpSchema } from "@/server/validators/auth";

export const POST = route(async (req) => {
  const { email } = await parseBody(req, requestOtpSchema);
  return ok({
    email,
    isNewUser: false,
    expiresInSeconds: 600,
    devCode: "000000",
  });
});

/*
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
*/
