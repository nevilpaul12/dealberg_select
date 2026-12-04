// /organisation/billing — what the company owes DealBerg for one month (?month=2026-12).
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { isMonth, MonthPicker, monthName, thisMonth } from "@/components/organisation/MonthPicker";
import { NoAccess, OrgShell } from "@/components/organisation/OrgShell";
import { getCurrentUser } from "@/server/auth/guards";
import { getStatement } from "@/server/services/finance";

export const metadata: Metadata = { title: "Billing — My organisation — DealBerg Select" };

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const day = (d: Date) => d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

export default async function BillingPage({ searchParams }: PageProps<"/organisation/billing">) {
  const me = await getCurrentUser();
  if (!me) redirect("/?login=1&next=/organisation/billing");
  if (me.role !== "ORG_ADMIN" || !me.organization) return <NoAccess />;

  const { month: asked } = await searchParams;
  const month = isMonth(asked) ? asked : thisMonth();
  const s = await getStatement(me, { month });

  return (
    <OrgShell org={me.organization} active="billing">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="font-heading text-3xl font-extrabold leading-tight text-ink [font-stretch:118%]">Statement for {monthName(month)}</h2>
          <p className="mt-1 text-sm text-ink/70">Your catalog and coupon discounts, and the cashback you fund. This is not a tax invoice.</p>
        </div>
        <MonthPicker key={month} fields={[{ name: "month", label: "Month", value: month }]} />
      </div>

      <dl className="mt-6 grid gap-4 sm:grid-cols-3">
        {(
          [
            ["Discounts", s.totals.discounts],
            ["Cashback", s.totals.cashback],
            [month === thisMonth() ? "Total so far" : "Total", s.totals.total],
          ] as const
        ).map(([label, amount]) => (
          <div key={label} className="rounded-2xl border border-line p-5">
            <dt className="text-sm text-ink/70">{label}</dt>
            <dd className="mt-2 font-heading text-2xl font-semibold tracking-tight text-ink">{inr.format(amount.toNumber())}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-6 overflow-hidden rounded-2xl border border-line">
        {s.lines.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-ink/70">Nothing to pay for this month.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-surface text-xs tracking-wider text-ink/70">
                <tr>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-3 py-3 font-medium">Employee</th>
                  <th className="px-3 py-3 font-medium">Order</th>
                  <th className="px-3 py-3 font-medium">For</th>
                  <th className="px-5 py-3 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {s.lines.map((l) => (
                  <tr key={l.id.toString()}>
                    <td className="px-5 py-3 text-ink/70">{day(l.date)}</td>
                    <td className="px-3 py-3">
                      <p className="font-medium text-ink">{l.employee}</p>
                      <p className="text-xs text-ink/70">{l.email}</p>
                    </td>
                    <td className="px-3 py-3 font-mono text-xs text-ink/70">{l.orderNumber}</td>
                    <td className="px-3 py-3 text-ink/70">
                      {l.type === "CASHBACK" ? "Cashback" : "Discount"}
                      {l.amount.lt(0) && " reversed"}
                    </td>
                    <td className="px-5 py-3 text-right font-medium tabular-nums text-ink">{inr.format(l.amount.toNumber())}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </OrgShell>
  );
}
