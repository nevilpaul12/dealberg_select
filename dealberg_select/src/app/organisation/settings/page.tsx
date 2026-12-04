// /organisation/settings — an ORG_ADMIN edits their organisation's profile.
//
// Editable: name, category, size, contact email, logo, address.
// Read-only (DealBerg verifies these at approval): GSTIN, email domains, status.
// The API enforces the same split (orgAdminUpdateOrganizationSchema), so hiding fields here is
// only for clarity, not for security.
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { type OrgSettings, OrgSettingsForm } from "@/components/organisation/OrgSettingsForm";
import { BenefitsForm } from "@/components/organisation/BenefitsForm";
import { PurchaseLimitForm } from "@/components/organisation/PurchaseLimitForm";
import { NoAccess, OrgShell } from "@/components/organisation/OrgShell";
import { getCurrentUser } from "@/server/auth/guards";
import { prisma } from "@/server/db";
import { orgDetailInclude } from "@/server/services/organization";

export const metadata: Metadata = { title: "Settings — My organisation — DealBerg Select" };

export default async function OrgSettingsPage() {
  const me = await getCurrentUser();
  if (!me) redirect("/?login=1&next=/organisation/settings");
  if (me.role !== "ORG_ADMIN" || !me.organization) return <NoAccess />;

  const org = await prisma.organization.findUniqueOrThrow({ where: { id: me.organization.id }, include: orgDetailInclude });

  // Plain values only (strings, not BigInt/Date) cross into the Client Component.
  const settings: OrgSettings = {
    id: org.id.toString(),
    name: org.name,
    size: org.size,
    category: org.category,
    email: org.email,
    logoUrl: org.logoUrl,
    gstin: org.gstin,
    status: org.status,
    domains: org.domains.map((d) => ({ domain: d.domain, primary: d.id === org.primaryDomain?.id })),
    address: org.address && {
      line1: org.address.line1,
      line2: org.address.line2,
      landmark: org.address.landmark,
      city: org.address.city,
      state: org.address.state,
      pincode: org.address.pincode,
    },
  };

  return (
    <OrgShell org={me.organization} active="settings">
      <OrgSettingsForm org={settings} />
      <PurchaseLimitForm
        orgId={settings.id}
        initial={org.purchaseLimitQty !== null && org.purchaseLimitPeriod !== null ? { quantity: org.purchaseLimitQty, period: org.purchaseLimitPeriod } : null}
      />
      <BenefitsForm
        orgId={settings.id}
        cashback={org.cashbackPercent && { percent: org.cashbackPercent.toNumber(), max: org.cashbackMax?.toNumber() ?? null }}
        byod={{ mode: org.byodMode, value: org.byodValue?.toNumber() ?? null }}
      />
    </OrgShell>
  );
}
