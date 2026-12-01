// /organisation — "My organisation" overview for an ORG_ADMIN.
//
// A Server Component: every number is computed on the server (src/server/services/org-dashboard.ts)
// and arrives as finished HTML. Only the chart is a Client Component, because it reacts to hover.
import { ArrowDownRight, ArrowRight, ArrowUpRight, Minus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { NoAccess, OrgShell } from "@/components/organisation/OrgShell";
import { SpendChart } from "@/components/organisation/SpendChart";
import { StatusBadge } from "@/components/ui/status-badge";
import { getCurrentUser } from "@/server/auth/guards";
import { getOrgDashboard } from "@/server/services/org-dashboard";

export const metadata: Metadata = { title: "My organisation — DealBerg Select" };

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const monthShort = (ym: string) => new Date(`${ym}-01T00:00:00`).toLocaleDateString("en-IN", { month: "short" });
const monthLong = (ym: string) => new Date(`${ym}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long" });
const dayTime = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

type Tone = "pending" | "success" | "info" | "muted";
const STATUS: Record<string, { label: string; tone: Tone }> = {
  PENDING: { label: "Awaiting confirmation", tone: "info" },
  CONFIRMED: { label: "Confirmed", tone: "success" },
  PROCESSING: { label: "Being packed", tone: "pending" },
  SHIPPED: { label: "Shipped", tone: "pending" },
  DELIVERED: { label: "Delivered", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "muted" },
  RETURNED: { label: "Returned", tone: "muted" },
};

export default async function OrganisationPage() {
  const me = await getCurrentUser();
  if (!me) redirect("/?login=1&next=/organisation");
  if (me.role !== "ORG_ADMIN" || !me.organization) return <NoAccess />;

  const d = await getOrgDashboard(me.organization.id);

  return (
    <OrgShell org={me.organization} active="overview">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-heading text-xl font-semibold tracking-tight text-ink">{monthLong(d.thisMonth)} at a glance</h2>
        <p className="text-xs text-ink/45">Cancelled and returned orders aren&apos;t counted · India time</p>
      </div>

      {/* KPI row */}
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <StatTile
          label="Active employees"
          value={d.people.active.toLocaleString("en-IN")}
          note={d.people.joinedThisMonth ? `+${d.people.joinedThisMonth} joined this month` : "No new joiners this month"}
          href="/organisation/employees"
          linkLabel="Manage"
        />
        <StatTile
          label="Orders this month"
          value={d.current.orders.toLocaleString("en-IN")}
          delta={countDelta(d.current.orders, d.previous.orders, monthShort(d.lastMonth))}
        />
      </div>

      {/* Chart */}
      <section className="mt-6 min-w-0 rounded-2xl border border-line p-5" aria-labelledby="spend-title">
        <h3 id="spend-title" className="font-medium text-ink">
          Spend by month
        </h3>
        <p className="mt-0.5 text-xs text-ink/50">Last 6 months · {monthLong(d.thisMonth)} highlighted</p>
        <div className="mt-6">
          <SpendChart data={d.months} />
        </div>
      </section>

      {/* Recent orders */}
      <section className="mt-6 min-w-0 rounded-2xl border border-line" aria-labelledby="recent-title">
        <h3 id="recent-title" className="px-5 pt-5 font-medium text-ink">
          Recent orders
        </h3>
        {d.recentOrders.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-ink/50">No one in your organisation has ordered yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wider text-ink/45">
                <tr>
                  <th className="px-5 py-2 font-medium">Employee</th>
                  <th className="px-3 py-2 font-medium">Order</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-5 py-2 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {d.recentOrders.map((o) => (
                  <tr key={o.id}>
                    <td className="px-5 py-3">
                      <p className="font-medium text-ink">{o.employee}</p>
                      <p className="text-xs text-ink/50">{dayTime(o.placedAt)}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-mono text-xs text-ink/70">{o.orderNumber}</p>
                      <p className="text-xs text-ink/50">
                        {o.itemCount} {o.itemCount === 1 ? "item" : "items"}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge tone={STATUS[o.status].tone}>{STATUS[o.status].label}</StatusBadge>
                    </td>
                    <td className="px-5 py-3 text-right font-medium tabular-nums text-ink">{inr.format(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </OrgShell>
  );
}

// ───────────────────────── Pieces ─────────────────────────

type Delta = { direction: "up" | "down" | "flat"; text: string };

/** "+3 vs Oct". Neutral colors on purpose: more orders isn't "good" or "bad" for an admin. */
function countDelta(now: number, before: number, label: string): Delta {
  const diff = now - before;
  return { direction: diff > 0 ? "up" : diff < 0 ? "down" : "flat", text: `${diff > 0 ? "+" : ""}${diff} vs ${label}` };
}

function StatTile({
  label,
  value,
  delta,
  note,
  href,
  linkLabel,
}: {
  label: string;
  value: string;
  delta?: Delta;
  note?: string;
  href?: string;
  linkLabel?: string;
}) {
  const Icon = delta?.direction === "up" ? ArrowUpRight : delta?.direction === "down" ? ArrowDownRight : Minus;
  return (
    <div className="flex flex-col rounded-2xl border border-line p-5">
      <p className="text-sm text-ink/55">{label}</p>
      <p className="mt-2 font-heading text-3xl font-semibold tracking-tight text-ink">{value}</p>
      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-ink/55">
        {delta ? (
          <span className="inline-flex items-center gap-1">
            <Icon className="size-3.5" aria-hidden />
            {delta.text}
          </span>
        ) : (
          <span>{note}</span>
        )}
        {href && (
          <Link href={href} className="group inline-flex items-center gap-1 font-medium text-ink hover:underline">
            {linkLabel} <ArrowRight className="size-3 transition group-hover:translate-x-0.5" />
          </Link>
        )}
      </div>
    </div>
  );
}
