// /organisation/catalogs — an ORG_ADMIN's own offers. DealBerg's offers are managed by DealBerg.
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { CatalogsView } from "@/components/organisation/CatalogsView";
import { NoAccess, OrgShell } from "@/components/organisation/OrgShell";
import { getCurrentUser } from "@/server/auth/guards";
import { listCoupons } from "@/server/services/coupon";
import { listCatalogs } from "@/server/services/offer-catalog";
import { listTeams } from "@/server/services/team";

import { toCatalogView, toCouponOption, todayInIndia } from "./view";

export const metadata: Metadata = { title: "Catalogs — My organisation — DealBerg Select" };

export default async function CatalogsPage() {
  const me = await getCurrentUser();
  if (!me) redirect("/?login=1&next=/organisation/catalogs");
  if (me.role !== "ORG_ADMIN" || !me.organization) return <NoAccess />;

  const [catalogs, teams, coupons] = await Promise.all([listCatalogs(me), listTeams(me), listCoupons(me)]);

  return (
    <OrgShell org={me.organization} active="catalogs">
      <CatalogsView
        catalogs={catalogs.map(toCatalogView)}
        teams={teams.map((t) => ({ id: t.id.toString(), name: t.name }))}
        coupons={coupons.map(toCouponOption)}
        today={todayInIndia()}
      />
    </OrgShell>
  );
}
