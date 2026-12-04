// /api/product-requests
//   GET  — employees: their own · ORG_ADMIN: their org's · SUPER_ADMIN: everyone's
//          ?status=NEW&q=airpods&orgId=&userId=&page=&limit=   (orgId/userId: SUPER_ADMIN only)
//   POST — { productName, brand?, productUrl?, quantity?, notes? }   employees of partner orgs
import { requireRole, requireUser } from "@/server/auth/guards";
import { created, ok, parseBody, parseQuery, route } from "@/server/http";
import { createProductRequest, listProductRequests } from "@/server/services/support";
import { createProductRequestSchema, listProductRequestsQuery } from "@/server/validators/support";

export const GET = route(async (req) => {
  const user = await requireUser();
  const { rows, meta } = await listProductRequests(user, parseQuery(req, listProductRequestsQuery));
  return ok(rows, meta);
});

export const POST = route(async (req) => {
  const user = await requireRole("EMPLOYEE", "ORG_ADMIN");
  return created(await createProductRequest(user, await parseBody(req, createProductRequestSchema)));
});
