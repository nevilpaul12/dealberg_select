// Order counts for DealBerg staff: per organisation, per person, and across the whole store.
//
//   placed    = every order, whatever happened to it since
//   shipped   = on the way right now (status SHIPPED)
//   delivered = delivered (status DELIVERED)
//
// One GROUP BY per list page, not one query per row.
import "server-only";

import type { OrderStatus } from "@/generated/prisma/enums";
import { prisma } from "@/server/db";

export type OrderCounts = { placed: number; shipped: number; delivered: number; byStatus: Partial<Record<OrderStatus, number>> };

export const emptyOrderCounts = (): OrderCounts => ({ placed: 0, shipped: 0, delivered: 0, byStatus: {} });

function add(counts: OrderCounts, status: OrderStatus, n: number) {
  counts.placed += n;
  counts.byStatus[status] = (counts.byStatus[status] ?? 0) + n;
  if (status === "SHIPPED") counts.shipped += n;
  if (status === "DELIVERED") counts.delivered += n;
}

/** Counts for each of `ids` (org ids or user ids). Ids with no orders are missing from the map. */
export async function orderCountsBy(field: "orgId" | "userId", ids: bigint[]): Promise<Map<bigint, OrderCounts>> {
  const out = new Map<bigint, OrderCounts>();
  if (ids.length === 0) return out;
  const rows =
    field === "orgId"
      ? (await prisma.order.groupBy({ by: ["orgId", "status"], where: { orgId: { in: ids } }, _count: { _all: true } })).map((r) => ({ id: r.orgId, status: r.status, n: r._count._all }))
      : (await prisma.order.groupBy({ by: ["userId", "status"], where: { userId: { in: ids } }, _count: { _all: true } })).map((r) => ({ id: r.userId, status: r.status, n: r._count._all }));
  for (const { id, status, n } of rows) {
    if (id === null) continue;
    const counts = out.get(id) ?? emptyOrderCounts();
    add(counts, status, n);
    out.set(id, counts);
  }
  return out;
}

/** Counts for one org or one user (or the whole store when both are omitted). */
export async function orderCounts(where: { orgId?: bigint; userId?: bigint } = {}): Promise<OrderCounts> {
  const rows = await prisma.order.groupBy({ by: ["status"], where, _count: { _all: true } });
  const counts = emptyOrderCounts();
  for (const r of rows) add(counts, r.status, r._count._all);
  return counts;
}
