// POST /api/auth/otp/request   { "email": "rahul.verma@ibm.com" }
// Step 1 of login: checks the email may sign in, then sends a 6-digit code.
// Response tells the UI whether to also ask for a name (first-time sign-in).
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
