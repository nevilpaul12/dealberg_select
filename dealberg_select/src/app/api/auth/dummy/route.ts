// POST /api/auth/dummy — instant dummy login while OTP/JWT auth is commented out.
import { resolveDummyUser } from "@/server/auth/dummy";
import { createDummySession } from "@/server/auth/session";
import { ok, parseBody, route } from "@/server/http";
import { dummyLoginSchema } from "@/server/validators/auth";

export const POST = route(async (req) => {
  const { email, firstName, lastName } = await parseBody(req, dummyLoginSchema);
  const user = await resolveDummyUser(email, firstName, lastName);
  await createDummySession(user.email);
  return ok(user);
});
