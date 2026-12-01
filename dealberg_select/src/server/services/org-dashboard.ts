// Numbers for the "My organisation" dashboard (ORG_ADMIN).
//
// Every query is filtered to ONE org (orders reach it through the user who placed them),
// so an admin can never see another organisation's figures.
//
// "This month" means the calendar month in India time (Asia/Kolkata). Timestamps are stored
// in UTC, so a 2 a.m. IST order on the 1st (8:30 p.m. UTC the day before) still counts in the new month.
//
// Cancelled and returned orders are left out of every count and total: they aren't spend.
import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db";

const MONTHS_IN_CHART = 6;

/** "2026-11" for a date, in India time. */
const istMonth = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).slice(0, 7);

/** The instant a month starts in India time: "2026-11" → 2026-10-31T18:30:00Z. */
const monthStart = (ym: string) => new Date(`${ym}-01T00:00:00+05:30`);

/** "2026-11" shifted by n months → "2026-08" for n = -3. */
function shiftMonth(ym: string, n: number) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export type MonthPoint = { month: string; orders: number; spend: number };

export async function getOrgDashboard(orgId: bigint) {
  const thisMonth = istMonth(new Date());
  const lastMonth = shiftMonth(thisMonth, -1);
  const chartFrom = shiftMonth(thisMonth, -(MONTHS_IN_CHART - 1));

  const [activeEmployees, joinedThisMonth, monthly, recentOrders] = await Promise.all([
    prisma.user.count({ where: { orgId, isActive: true } }),
    prisma.user.count({ where: { orgId, createdAt: { gte: monthStart(thisMonth) } } }),

    // Orders and spend per month in ONE query. Prisma's query builder can't group by
    // "month in India time", so this uses raw SQL. The ${...} values are sent as bound
    // parameters (never pasted into the SQL text), which is what makes $queryRaw safe from SQL injection.
    prisma.$queryRaw<{ month: string; orders: number; spend: Prisma.Decimal | null }[]>`
      SELECT to_char((o.placed_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM') AS month,
             COUNT(*)::int        AS orders,
             SUM(o.total_amount)  AS spend
      FROM orders o
      JOIN users u ON u.id = o.user_id
      WHERE u.org_id = ${orgId}
        AND o.placed_at >= ${monthStart(chartFrom)}
        AND o.status NOT IN ('CANCELLED', 'RETURNED')
      GROUP BY 1
      ORDER BY 1`,

    prisma.order.findMany({
      where: { user: { orgId } },
      orderBy: { placedAt: "desc" },
      take: 6,
      select: {
        id: true,
        orderNumber: true,
        status: true,
        totalAmount: true,
        placedAt: true,
        user: { select: { firstName: true, lastName: true } },
        _count: { select: { items: true } },
      },
    }),
  ]);

  // Fill months with no orders with zeros, so the chart always shows 6 columns.
  const byMonth = new Map(monthly.map((r) => [r.month, r]));
  const months: MonthPoint[] = Array.from({ length: MONTHS_IN_CHART }, (_, i) => {
    const month = shiftMonth(chartFrom, i);
    const r = byMonth.get(month);
    return { month, orders: r?.orders ?? 0, spend: Number(r?.spend ?? 0) };
  });

  return {
    thisMonth,
    lastMonth,
    people: { active: activeEmployees, joinedThisMonth },
    current: months.at(-1)!,
    previous: months.at(-2)!,
    months,
    recentOrders: recentOrders.map((o) => ({
      id: o.id.toString(),
      orderNumber: o.orderNumber,
      status: o.status,
      total: Number(o.totalAmount),
      placedAt: o.placedAt.toISOString(),
      itemCount: o._count.items,
      employee: [o.user.firstName, o.user.lastName].filter(Boolean).join(" "),
    })),
  };
}

export type OrgDashboard = Awaited<ReturnType<typeof getOrgDashboard>>;
