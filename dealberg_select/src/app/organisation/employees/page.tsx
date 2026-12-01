// /organisation/employees — an ORG_ADMIN manages the people in their own organization.
//
// Server Component: it checks who you are and loads the first page of employees on the
// server, so the table arrives already filled in. Filters live in the URL (?q=&role=&isActive=&page=),
// so changing one re-runs this component on the server with the new searchParams.
// Adding, editing and deactivating happen in <EmployeesView> (a Client Component), which calls
// the same /api/users endpoints Postman uses, then asks this page to refresh.
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { type EmployeeRow, EmployeesView } from "@/components/organisation/EmployeesView";
import { NoAccess, OrgShell } from "@/components/organisation/OrgShell";
import { getCurrentUser } from "@/server/auth/guards";
import { prisma } from "@/server/db";
import { listUsers } from "@/server/services/user";
import { listUsersQuery } from "@/server/validators/user";

export const metadata: Metadata = { title: "Employees — My organisation — DealBerg Select" };

const PAGE_SIZE = 20;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function EmployeesPage({ searchParams }: PageProps<"/organisation/employees">) {
  // proxy.ts already bounced visitors with no session cookie. This is the real check:
  // the user is re-read from the database, so a demoted or disabled admin is stopped here.
  const me = await getCurrentUser();
  if (!me) redirect("/?login=1&next=/organisation/employees");
  if (me.role !== "ORG_ADMIN" || !me.organization) return <NoAccess />;

  const sp = await searchParams;
  // Bad values in the URL (?page=abc) fall back to defaults instead of crashing the page.
  // orgId is deliberately NOT read from the URL: listUsers() pins an ORG_ADMIN to their own org anyway.
  const parsed = listUsersQuery.safeParse({ q: one(sp.q), role: one(sp.role), isActive: one(sp.isActive), page: one(sp.page), limit: PAGE_SIZE });
  const query = parsed.success ? parsed.data : listUsersQuery.parse({ limit: PAGE_SIZE });

  const orgId = me.organization.id;
  const [{ users, meta }, domains, activeCount] = await Promise.all([
    listUsers(me, query),
    prisma.orgDomain.findMany({ where: { orgId }, select: { domain: true }, orderBy: { createdAt: "asc" } }),
    prisma.user.count({ where: { orgId, isActive: true } }),
  ]);

  // Only plain, serialisable values cross from server to client: BigInt ids become strings,
  // Dates become ISO strings — the same shapes the JSON API returns.
  const rows: EmployeeRow[] = users.map((u) => ({
    id: u.id.toString(),
    firstName: u.firstName,
    lastName: u.lastName,
    email: u.email,
    phone: u.phone,
    role: u.role,
    gender: u.gender,
    joiningDate: u.joiningDate?.toISOString().slice(0, 10) ?? null,
    isActive: u.isActive,
    createdAt: u.createdAt.toISOString(),
  }));

  return (
    <OrgShell org={me.organization} active="employees">
      <EmployeesView
        me={{ id: me.id.toString() }}
        org={{ name: me.organization.name, domains: domains.map((d) => d.domain), activeCount }}
        rows={rows}
        meta={meta}
        filters={{ q: query.q ?? "", role: query.role ?? "", isActive: query.isActive === undefined ? "" : String(query.isActive) }}
      />
    </OrgShell>
  );
}
