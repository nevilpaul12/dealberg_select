// /api/me — the signed-in user's own profile.
//   GET   — who am I? 401 if not signed in (the frontend's "am I logged in?" check)
//   PATCH — update my name, phone, gender, dob, photo. Role, org and email can't be changed here.
import { requireUser } from "@/server/auth/guards";
import { prisma } from "@/server/db";
import { ok, parseBody, route } from "@/server/http";
import { userSelect } from "@/server/services/user";
import { updateMeSchema } from "@/server/validators/user";

export const GET = route(async () => {
  return ok(await requireUser());
});

export const PATCH = route(async (req) => {
  const me = await requireUser();
  const input = await parseBody(req, updateMeSchema); // phone taken by someone else → 409
  const user = await prisma.user.update({ where: { id: me.id }, data: input, select: userSelect });
  return ok(user);
});
