// GET /api/admin/stats — every number on the admin console's dashboard, in one call.  SUPER_ADMIN
//
//   { organizations: { total, active, inactive },
//     users:          { total, active },
//     orders:         { placed, shipped, delivered, byStatus },
//     challenges:     { total, waiting },
//     productRequests:{ total, new, byStatus },
//     supportTickets: { total, open, byStatus },
//     admins:         { total, full, view } }
import { requireRole } from "@/server/auth/guards";
import { prisma } from "@/server/db";
import { ok, route } from "@/server/http";
import { orderCounts } from "@/server/services/order-stats";

/** [{ status: "NEW", _count: { _all: 3 } }, …] → { NEW: 3, … } */
const byStatus = <K extends string>(rows: { status: K; _count: { _all: number } }[]) =>
  Object.fromEntries(rows.map((r) => [r.status, r._count._all])) as Partial<Record<K, number>>;
const sum = (counts: Partial<Record<string, number>>) => Object.values(counts).reduce<number>((a, n) => a + (n ?? 0), 0);

export const GET = route(async () => {
  await requireRole("SUPER_ADMIN");

  const [orgs, users, activeUsers, orders, challenges, requests, tickets, admins] = await Promise.all([
    prisma.organization.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.user.count({ where: { role: { not: "SUPER_ADMIN" } } }),
    prisma.user.count({ where: { role: { not: "SUPER_ADMIN" }, isActive: true } }),
    orderCounts(),
    prisma.priceChallenge.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.productRequest.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.supportTicket.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.user.groupBy({ by: ["adminAccess"], where: { role: "SUPER_ADMIN", isActive: true }, _count: { _all: true } }),
  ]);

  const orgCounts = byStatus(orgs);
  const challengeCounts = byStatus(challenges);
  const requestCounts = byStatus(requests);
  const ticketCounts = byStatus(tickets);
  const adminCounts = Object.fromEntries(admins.map((a) => [a.adminAccess, a._count._all]));

  return ok({
    organizations: { total: sum(orgCounts), active: orgCounts.ACTIVE ?? 0, inactive: orgCounts.INACTIVE ?? 0 },
    users: { total: users, active: activeUsers },
    orders,
    challenges: { total: sum(challengeCounts), waiting: challengeCounts.SUBMITTED ?? 0, byStatus: challengeCounts },
    productRequests: { total: sum(requestCounts), new: requestCounts.NEW ?? 0, byStatus: requestCounts },
    supportTickets: { total: sum(ticketCounts), open: (ticketCounts.OPEN ?? 0) + (ticketCounts.IN_PROGRESS ?? 0), byStatus: ticketCounts },
    admins: { total: (adminCounts.FULL ?? 0) + (adminCounts.VIEW ?? 0), full: adminCounts.FULL ?? 0, view: adminCounts.VIEW ?? 0 },
  });
});
