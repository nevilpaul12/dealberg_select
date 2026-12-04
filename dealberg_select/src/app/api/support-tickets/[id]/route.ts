// /api/support-tickets/:id
//   GET   — one ticket (same visibility as the list)
//   PATCH — { status?, resolution? }   SUPER_ADMIN. RESOLVED needs a resolution (the answer).
import { requireRole, requireUser } from "@/server/auth/guards";
import { ok, parseBody, parseId, route } from "@/server/http";
import { getSupportTicket, updateSupportTicket } from "@/server/services/support";
import { updateSupportTicketSchema } from "@/server/validators/support";

type Ctx = RouteContext<"/api/support-tickets/[id]">;

export const GET = route(async (_req, ctx: Ctx) => {
  const user = await requireUser();
  return ok(await getSupportTicket(user, parseId((await ctx.params).id, "Support ticket")));
});

export const PATCH = route(async (req, ctx: Ctx) => {
  const admin = await requireRole("SUPER_ADMIN");
  const id = parseId((await ctx.params).id, "Support ticket");
  return ok(await updateSupportTicket(admin, id, await parseBody(req, updateSupportTicketSchema)));
});
