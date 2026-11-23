// POST /api/auth/otp/verify   { "email": "...", "code": "123456", "firstName"?: "...", "lastName"?: "..." }
// Step 2 of login: checks the code, creates the account on first sign-in, sets the session cookie.
import { resolveLoginTarget } from "@/server/auth/login";
import { consumeCode } from "@/server/auth/otp";
import { createSession } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { badRequest, ok, parseBody, route } from "@/server/http";
import { userSelect } from "@/server/services/user";
import { verifyOtpSchema } from "@/server/validators/auth";

export const POST = route(async (req) => {
  const { email, code, firstName, lastName } = await parseBody(req, verifyOtpSchema);
  const target = await resolveLoginTarget(email);

  // Check this BEFORE consuming the code, so a missing name doesn't burn a valid code.
  if (target.kind === "new" && !firstName) {
    throw badRequest("Tell us your name to finish creating your account", [{ field: "firstName", message: "Required" }]);
  }

  await consumeCode(email, code);

  const user =
    target.kind === "existing"
      ? await prisma.user.findUniqueOrThrow({ where: { id: target.user.id }, select: userSelect })
      : await prisma.user.create({
          // Self sign-up: always an EMPLOYEE of the org that owns the email domain. No phone yet.
          data: { email, firstName: firstName!, lastName, role: "EMPLOYEE", orgId: target.orgId },
          select: userSelect,
        });

  await createSession(user);
  return ok(user);
});
