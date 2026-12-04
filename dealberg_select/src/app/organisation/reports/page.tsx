// /organisation/reports — spend, savings and cashback per employee and team (?from=2026-10&to=2026-12),
// plus the latest entries of the transaction log (?page=2).
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { isMonth, MonthPicker, thisMonth } from "@/components/organisation/MonthPicker";
import { NoAccess, OrgShell } from "@/components/organisation/OrgShell";
import { getCurrentUser } from "@/server/auth/guards";
import { getReport, listTransactions } from "@/server/services/finance";

export const metadata: Metadata = { title: "Reports — My organisation — DealBerg Select" };

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const money = (d: { toNumber(): number }) => inr.format(d.toNumber());
const when = (d: Date) => d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

const COLUMNS = [
  ["paidByEmployees", "Paid by employees"],
  ["companyDiscounts", "Paid by company"],
  ["dealbergDiscounts", "Paid by DealBerg"],
  ["cashback", "Cashback"],
  ["reimbursed", "Reimbursed"],
] as const;

const TYPE = { PURCHASE: "Purchase", DISCOUNT: "Discount", CASHBACK: "Cashback", REIMBURSEMENT: "Reimbursement" };
const PAYER = { EMPLOYEE: "Employee", COMPANY: "Company", DEALBERG: "DealBerg" };

type Row = { id: bigint; name: string; note?: string } & Record<(typeof COLUMNS)[number][0], { toNumber(): number }>;

export default async function ReportsPage({ searchParams }: PageProps<"/organisation/reports">) {
  const me = await getCurrentUser();
  if (!me) redirect("/?login=1&next=/organisation/reports");
  if (me.role !== "ORG_ADMIN" || !me.organization) return <NoAccess />;

  const sp = await searchParams;
  const to = isMonth(sp.to) ? sp.to : thisMonth();
  const from = isMonth(sp.from) && sp.from <= to ? sp.from : to;
  const page = /^[1-9]\d{0,4}$/.test(String(sp.page)) ? Number(sp.page) : 1;
  const [report, log] = await Promise.all([getReport(me, { from, to }), listTransactions(me, { page, limit: 20 })]);

  return (
    <OrgShell org={me.organization} active="reports">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="font-heading text-3xl font-extrabold leading-tight text-ink [font-stretch:118%]">Reports</h2>
          <p className="mt-1 text-sm text-ink/70">Cancelled and returned orders are taken out in the month that happens.</p>
        </div>
        <MonthPicker
          key={`${from}:${to}`}
          fields={[
            { name: "from", label: "From", value: from },
            { name: "to", label: "To", value: to },
          ]}
        />
      </div>

      <dl className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {COLUMNS.map(([key, label]) => (
          <div key={key} className="rounded-2xl border border-line p-5">
            <dt className="text-sm text-ink/70">{label}</dt>
            <dd className="mt-2 font-heading text-xl font-semibold tracking-tight text-ink">{money(report.total[key])}</dd>
          </div>
        ))}
      </dl>

      <Table title="By employee" empty="No activity in these months." rows={report.employees.map((e) => ({ ...e, note: e.email }))} />
      <Table title="By team" note="Someone in several teams counts in each of them." empty="You have no teams yet." rows={report.teams} />

      <section className="mt-8 overflow-hidden rounded-2xl border border-line" aria-labelledby="log-title">
        <h3 id="log-title" className="px-5 pt-5 font-medium text-ink">
          Transaction log
        </h3>
        <p className="px-5 pb-3 text-xs text-ink/70">All months, newest first</p>
        {log.rows.length === 0 ? (
          <p className="px-5 pb-10 pt-6 text-center text-sm text-ink/70">No transactions yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <tbody className="divide-y divide-line border-t border-line">
                {log.rows.map((r) => (
                  <tr key={r.id.toString()}>
                    <td className="px-5 py-3 text-ink/70">{when(r.createdAt)}</td>
                    <td className="px-3 py-3 font-medium text-ink">{[r.user.firstName, r.user.lastName].filter(Boolean).join(" ")}</td>
                    <td className="px-3 py-3 font-mono text-xs text-ink/70">{r.order.orderNumber}</td>
                    <td className="px-3 py-3 text-ink/70">
                      {TYPE[r.type]}
                      {r.amount.lt(0) && " reversed"} · {PAYER[r.payer]}
                    </td>
                    <td className="px-5 py-3 text-right font-medium tabular-nums text-ink">{money(r.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {log.meta.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-line px-5 py-3 text-sm text-ink/70">
            <p>
              Page {log.meta.page} of {log.meta.totalPages}
            </p>
            <div className="flex gap-4 font-medium text-ink">
              {page > 1 && <Link href={`?from=${from}&to=${to}&page=${page - 1}`}>Previous</Link>}
              {page < log.meta.totalPages && <Link href={`?from=${from}&to=${to}&page=${page + 1}`}>Next</Link>}
            </div>
          </div>
        )}
      </section>
    </OrgShell>
  );
}

function Table({ title, note, empty, rows }: { title: string; note?: string; empty: string; rows: Row[] }) {
  return (
    <section className="mt-8 overflow-hidden rounded-2xl border border-line">
      <h3 className="px-5 pt-5 font-medium text-ink">{title}</h3>
      {note && <p className="px-5 text-xs text-ink/70">{note}</p>}
      {rows.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-ink/70">{empty}</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-surface text-xs tracking-wider text-ink/70">
              <tr>
                <th className="px-5 py-3 font-medium">Name</th>
                {COLUMNS.map(([key, label]) => (
                  <th key={key} className="px-3 py-3 text-right font-medium">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.id.toString()}>
                  <td className="px-5 py-3">
                    <p className="font-medium text-ink">{r.name}</p>
                    {r.note && <p className="text-xs text-ink/70">{r.note}</p>}
                  </td>
                  {COLUMNS.map(([key]) => (
                    <td key={key} className="px-3 py-3 text-right tabular-nums text-ink/80">
                      {money(r[key])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
