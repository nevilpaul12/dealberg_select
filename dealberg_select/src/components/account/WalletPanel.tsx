"use client";

import { useEffect, useState } from "react";

import { api, type ApiWallet } from "@/lib/api";
import { formatDateTime, formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";

const LABEL: Record<ApiWallet["entries"][number]["type"], string> = {
  EARNED: "Cashback earned",
  REDEEMED: "Used at checkout",
  RESTORED: "Given back",
  REVERSED: "Cashback reversed (order returned)",
};

export function WalletPanel() {
  const [wallet, setWallet] = useState<ApiWallet | "error" | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    api<ApiWallet>("/api/wallet", { signal: ctrl.signal })
      .then(setWallet)
      .catch(() => !ctrl.signal.aborted && setWallet("error"));
    return () => ctrl.abort();
  }, []);

  if (wallet === null) return <div className="h-32 animate-pulse rounded-2xl bg-surface" />;
  if (wallet === "error") return <p className="rounded-2xl border border-line p-6 text-sm text-ink/70">We couldn&apos;t load your wallet. Please reload the page.</p>;

  return (
    <div className="rounded-2xl border border-line bg-white p-6">
      <p className="text-base text-ink/80">Balance</p>
      <p className="mt-1 price text-5xl font-extrabold text-ink">{formatINR(Number(wallet.balance))}</p>
      {wallet.entries.length === 0 ? (
        <p className="mt-4 text-sm text-ink/70">Nothing here yet. Cashback arrives once an order is delivered and paid.</p>
      ) : (
        <ul className="mt-5 divide-y divide-line border-t border-line">
          {wallet.entries.map((e) => {
            const amount = Number(e.amount);
            return (
              <li key={e.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-ink">{LABEL[e.type]}</p>
                  <p className="truncate text-xs text-ink/70">
                    {e.order.orderNumber} · {formatDateTime(new Date(e.createdAt).getTime())}
                  </p>
                </div>
                <p className={cn("shrink-0 font-semibold tabular-nums", amount < 0 ? "text-ink" : "text-success")}>
                  {amount < 0 ? "− " : "+ "}
                  {formatINR(Math.abs(amount))}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
