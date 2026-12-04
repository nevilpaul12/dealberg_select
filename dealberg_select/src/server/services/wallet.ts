// The employee's wallet: cashback in, spending out. It can only be spent on DealBerg Select.
// The balance is never stored; it's the sum of the append-only wallet_entries rows.
import "server-only";

import { Prisma } from "@/generated/prisma/client";
import type { AuthUser } from "@/server/auth/guards";
import { prisma } from "@/server/db";

export async function walletBalance(userId: bigint, db: Pick<Prisma.TransactionClient, "walletEntry"> = prisma) {
  const { _sum } = await db.walletEntry.aggregate({ _sum: { amount: true }, where: { userId } });
  return _sum.amount ?? new Prisma.Decimal(0);
}

export async function getWallet(user: AuthUser) {
  const [balance, entries] = await Promise.all([
    walletBalance(user.id),
    prisma.walletEntry.findMany({
      where: { userId: user.id },
      orderBy: { id: "desc" },
      take: 50,
      select: { id: true, type: true, amount: true, createdAt: true, order: { select: { orderNumber: true } } },
    }),
  ]);
  return { balance, entries };
}
