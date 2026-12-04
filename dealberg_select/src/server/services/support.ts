// Product requests ("please stock this") and support tickets ("I need help").
//
// Who sees what:
//   SUPER_ADMIN → everything, filterable by org and person
//   ORG_ADMIN   → everything from their own organisation
//   EMPLOYEE    → only their own
// Only DealBerg staff change a request's or ticket's status. Out-of-scope ids answer 404.
//
//   Product request: NEW → REVIEWING → ADDED | DECLINED   (any move allowed; staff fix mistakes)
//   Ticket:          OPEN → IN_PROGRESS → RESOLVED → CLOSED (likewise)
import "server-only";

import type { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";
import type { AuthUser } from "@/server/auth/guards";
import { prisma } from "@/server/db";
import { badRequest, forbidden, notFound, paginate } from "@/server/http";
import type {
  createProductRequestSchema,
  createSupportTicketSchema,
  listProductRequestsQuery,
  listSupportTicketsQuery,
  updateProductRequestSchema,
  updateSupportTicketSchema,
} from "@/server/validators/support";

const person = { select: { id: true, firstName: true, lastName: true, email: true, organization: { select: { id: true, name: true } } } } as const;
const handler = { select: { id: true, firstName: true, lastName: true, email: true } } as const;

/** Rows this person may see. Works for both tables: both have userId and orgId. */
function scope(actor: AuthUser): { userId?: bigint; orgId?: bigint } {
  if (actor.role === "SUPER_ADMIN") return {};
  if (actor.role === "ORG_ADMIN" && actor.organization) return { orgId: actor.organization.id };
  return { userId: actor.id };
}

/** Staff-only filters (?orgId=, ?userId=); ignored for everyone else, whose scope wins anyway. */
const staffFilters = (actor: AuthUser, f: { orgId?: bigint; userId?: bigint }) =>
  actor.role === "SUPER_ADMIN" ? { ...(f.orgId && { orgId: f.orgId }), ...(f.userId && { userId: f.userId }) } : {};

function requireEmployee(actor: AuthUser) {
  if (!actor.organization) throw forbidden("This is for employees of partner companies");
  return actor.organization.id;
}

// ───────────────────────── Product requests ─────────────────────────

const requestInclude = { user: person, handledBy: handler } satisfies Prisma.ProductRequestInclude;

export async function createProductRequest(actor: AuthUser, input: z.output<typeof createProductRequestSchema>) {
  const orgId = requireEmployee(actor);
  return prisma.productRequest.create({ data: { ...input, userId: actor.id, orgId }, include: requestInclude });
}

export async function listProductRequests(actor: AuthUser, query: z.output<typeof listProductRequestsQuery>) {
  const { q, status, orgId, userId, ...page } = query;
  const where: Prisma.ProductRequestWhereInput = {
    ...(status && { status }),
    ...(q && { OR: [{ productName: { contains: q, mode: "insensitive" } }, { brand: { contains: q, mode: "insensitive" } }] }),
    ...staffFilters(actor, { orgId, userId }),
    ...scope(actor), // last: can't be widened by filters
  };
  const { skip, take, meta } = paginate(page);
  const [rows, total] = await Promise.all([
    prisma.productRequest.findMany({ where, include: requestInclude, orderBy: { id: "desc" }, skip, take }),
    prisma.productRequest.count({ where }),
  ]);
  return { rows, meta: meta(total) };
}

export async function getProductRequest(actor: AuthUser, id: bigint) {
  const row = await prisma.productRequest.findFirst({ where: { id, ...scope(actor) }, include: requestInclude });
  if (!row) throw notFound("Product request");
  return row;
}

export async function updateProductRequest(actor: AuthUser, id: bigint, input: z.output<typeof updateProductRequestSchema>) {
  const current = await getProductRequest(actor, id);
  if (input.status === "DECLINED" && !(input.adminNote ?? current.adminNote)) {
    throw badRequest("Say why it was declined, so the employee knows", [{ field: "adminNote", message: "Required when declining" }]);
  }
  return prisma.productRequest.update({
    where: { id },
    data: { ...input, handledById: actor.id, handledAt: new Date() },
    include: requestInclude,
  });
}

// ───────────────────────── Support tickets ─────────────────────────

const ticketInclude = {
  user: person,
  handledBy: handler,
  order: { select: { id: true, orderNumber: true, status: true } },
} satisfies Prisma.SupportTicketInclude;

export async function createSupportTicket(actor: AuthUser, input: z.output<typeof createSupportTicketSchema>) {
  const orgId = requireEmployee(actor);
  const { orderNumber, ...data } = input;
  let orderId: bigint | undefined;
  if (orderNumber) {
    // Only their own order: someone else's order number is "not found", never confirmed.
    const order = await prisma.order.findFirst({ where: { orderNumber: orderNumber.toUpperCase(), userId: actor.id }, select: { id: true } });
    if (!order) throw badRequest("We couldn't find that order on your account", [{ field: "orderNumber", message: "Not one of your orders" }]);
    orderId = order.id;
  }
  return prisma.supportTicket.create({ data: { ...data, orderId, userId: actor.id, orgId }, include: ticketInclude });
}

export async function listSupportTickets(actor: AuthUser, query: z.output<typeof listSupportTicketsQuery>) {
  const { q, status, category, orgId, userId, ...page } = query;
  const where: Prisma.SupportTicketWhereInput = {
    ...(status && { status }),
    ...(category && { category }),
    ...(q && { OR: [{ subject: { contains: q, mode: "insensitive" } }, { message: { contains: q, mode: "insensitive" } }] }),
    ...staffFilters(actor, { orgId, userId }),
    ...scope(actor),
  };
  const { skip, take, meta } = paginate(page);
  const [rows, total] = await Promise.all([
    // Open tickets oldest first would be a queue; the list is newest first and filtered by status instead.
    prisma.supportTicket.findMany({ where, include: ticketInclude, orderBy: { id: "desc" }, skip, take }),
    prisma.supportTicket.count({ where }),
  ]);
  return { rows, meta: meta(total) };
}

export async function getSupportTicket(actor: AuthUser, id: bigint) {
  const row = await prisma.supportTicket.findFirst({ where: { id, ...scope(actor) }, include: ticketInclude });
  if (!row) throw notFound("Support ticket");
  return row;
}

export async function updateSupportTicket(actor: AuthUser, id: bigint, input: z.output<typeof updateSupportTicketSchema>) {
  const current = await getSupportTicket(actor, id);
  const status = input.status ?? current.status;
  const done = status === "RESOLVED" || status === "CLOSED";
  if (input.status === "RESOLVED" && !(input.resolution ?? current.resolution)) {
    throw badRequest("Write the answer the employee will see", [{ field: "resolution", message: "Required when resolving" }]);
  }
  return prisma.supportTicket.update({
    where: { id },
    data: {
      ...input,
      handledById: actor.id,
      // Stamped when it's first resolved or closed; cleared if it's reopened.
      resolvedAt: done ? (current.resolvedAt ?? new Date()) : null,
    },
    include: ticketInclude,
  });
}
