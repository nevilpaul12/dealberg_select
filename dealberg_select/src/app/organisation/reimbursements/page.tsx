// /organisation/reimbursements — BYOD claims the company's admin decides (?page=2).
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { NoAccess, OrgShell } from "@/components/organisation/OrgShell";
import { ReimbursementsView } from "@/components/organisation/ReimbursementsView";
import { getCurrentUser } from "@/server/auth/guards";
import { listReimbursements } from "@/server/services/reimbursement";

export const metadata: Metadata = { title: "Reimbursements — My organisation — DealBerg Select" };

export default async function ReimbursementsPage({ searchParams }: PageProps<"/organisation/reimbursements">) {
  const me = await getCurrentUser();
  if (!me) redirect("/?login=1&next=/organisation/reimbursements");
  if (me.role !== "ORG_ADMIN" || !me.organization) return <NoAccess />;

  const { page } = await searchParams;
  const { rows, meta } = await listReimbursements(me, { page: /^[1-9]\d{0,4}$/.test(String(page)) ? Number(page) : 1, limit: 20 });

  return (
    <OrgShell org={me.organization} active="reimbursements">
      <ReimbursementsView
        meta={meta}
        rows={rows.map((r) => ({
          id: r.id.toString(),
          employee: [r.user.firstName, r.user.lastName].filter(Boolean).join(" "),
          email: r.user.email,
          own: r.user.id === me.id,
          orderNumber: r.order.orderNumber,
          items: r.order.items.map((i) => `${i.quantity} × ${i.productName}`).join(", "),
          paid: r.order.subTotal.toNumber(),
          amount: r.amount.toNumber(),
          status: r.status,
          note: r.note,
          reference: r.reference,
        }))}
      />
    </OrgShell>
  );
}
