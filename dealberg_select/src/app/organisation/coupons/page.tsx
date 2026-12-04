// /organisation/coupons — an ORG_ADMIN's own coupons. DealBerg's are managed by DealBerg.
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { CouponsView } from "@/components/organisation/CouponsView";
import { NoAccess, OrgShell } from "@/components/organisation/OrgShell";
import { getCurrentUser } from "@/server/auth/guards";
import { listCoupons } from "@/server/services/coupon";
import { listCatalogs } from "@/server/services/offer-catalog";

export const metadata: Metadata = { title: "Coupons — My organisation — DealBerg Select" };

export default async function CouponsPage() {
  const me = await getCurrentUser();
  if (!me) redirect("/?login=1&next=/organisation/coupons");
  if (me.role !== "ORG_ADMIN" || !me.organization) return <NoAccess />;

  const [coupons, catalogs] = await Promise.all([listCoupons(me), listCatalogs(me)]);

  return (
    <OrgShell org={me.organization} active="coupons">
      <CouponsView
        // Today in India, from the server, so it matches the rule the API applies.
        today={new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })}
        catalogs={catalogs.map((c) => ({ id: c.id.toString(), name: c.name }))}
        coupons={coupons.map((c) => ({
          id: c.id.toString(),
          name: c.name,
          code: c.code,
          discountPercent: c.discountPercent.toNumber(),
          maxDiscount: c.maxDiscount?.toNumber() ?? null,
          minTotal: c.minTotal?.toNumber() ?? null,
          catalogs: c.catalogs && c.catalogs.map((x) => ({ id: x.id.toString(), name: x.name })),
          startsOn: c.startsOn,
          expiresOn: c.expiresOn,
          isActive: c.isActive,
          status: c.status,
        }))}
      />
    </OrgShell>
  );
}
