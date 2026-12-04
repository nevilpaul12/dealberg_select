// /api/users                         SUPER_ADMIN (all users) · ORG_ADMIN (own org only)
//   GET  — list   ?q=rahul&orgId=1&role=EMPLOYEE&isActive=true&teamId=3&notInTeamId=4&page=1&limit=20
//   POST — create { firstName, lastName?, email, phone (required), role?, orgId?, ... }
import { requireRole } from "@/server/auth/guards";
import { created, ok, parseBody, parseQuery, route } from "@/server/http";
import { createUserByAdmin, listUsers } from "@/server/services/user";
import { adminCreateUserSchema, listUsersQuery } from "@/server/validators/user";

export const GET = route(async (req) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  const { users, meta } = await listUsers(actor, parseQuery(req, listUsersQuery));
  return ok(users, meta);
});

export const POST = route(async (req) => {
  const actor = await requireRole("SUPER_ADMIN", "ORG_ADMIN");
  const input = await parseBody(req, adminCreateUserSchema); // phone is mandatory here
  return created(await createUserByAdmin(actor, input));
});
