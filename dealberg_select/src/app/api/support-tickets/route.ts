// /api/support-tickets
//   GET  — employees: their own · ORG_ADMIN: their org's · SUPER_ADMIN: everyone's
//          ?status=OPEN&category=ORDER&q=refund&orgId=&userId=&page=&limit=   (orgId/userId: SUPER_ADMIN only)
//   POST — { category?, subject, message, orderNumber? }   employees of partner orgs
import { requireRole, requireUser } from "@/server/auth/guards";
import { created, ok, parseBody, parseQuery, route } from "@/server/http";
import { createSupportTicket, listSupportTickets } from "@/server/services/support";
import { createSupportTicketSchema, listSupportTicketsQuery } from "@/server/validators/support";

export const GET = route(async (req) => {
  const user = await requireUser();
  const { rows, meta } = await listSupportTickets(user, parseQuery(req, listSupportTicketsQuery));
  return ok(rows, meta);
});

export const POST = route(async (req) => {
  const user = await requireRole("EMPLOYEE", "ORG_ADMIN");
  return created(await createSupportTicket(user, await parseBody(req, createSupportTicketSchema)));
});
