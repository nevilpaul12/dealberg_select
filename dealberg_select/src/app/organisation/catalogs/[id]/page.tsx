// /organisation/catalogs/:id — one catalog: who it's for, and its products.
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { CatalogDetailView, type CatalogProductRow } from "@/components/organisation/CatalogDetailView";
import { NoAccess, OrgShell } from "@/components/organisation/OrgShell";
import { getCurrentUser } from "@/server/auth/guards";
import { getProduct, getSuperCategories } from "@/server/catalog";
import { AppError, parseId } from "@/server/http";
import { listCoupons } from "@/server/services/coupon";
import { getCatalogDetail } from "@/server/services/offer-catalog";
import { listTeams } from "@/server/services/team";

import { toCatalogView, toCouponOption, todayInIndia } from "../view";

export const metadata: Metadata = { title: "Catalog — My organisation — DealBerg Select" };

export default async function CatalogPage({ params }: PageProps<"/organisation/catalogs/[id]">) {
  const { id } = await params;
  const me = await getCurrentUser();
  if (!me) redirect(`/?login=1&next=${encodeURIComponent(`/organisation/catalogs/${id}`)}`);
  if (me.role !== "ORG_ADMIN" || !me.organization) return <NoAccess />;

  const catalog = await Promise.resolve()
    .then(() => getCatalogDetail(me, parseId(id, "Catalog")))
    .catch((err: unknown) => {
      if (err instanceof AppError && err.status === 404) notFound();
      throw err;
    });

  const [teams, coupons, supers, products] = await Promise.all([
    listTeams(me),
    listCoupons(me),
    getSuperCategories().catch(() => []),
    // Names and prices come from the products API. If it's down, the page still works without them.
    Promise.all(
      catalog.products.map(async ({ productId, type, value }): Promise<CatalogProductRow> => {
        const product = await getProduct(productId.toString()).catch(() => null);
        return { productId: productId.toString(), offer: type && value && { type, value: value.toNumber() }, product: product && { name: product.name, image: product.image, price: product.price } };
      }),
    ),
  ]);

  const categories = supers.flatMap((s) => s.categories.filter((c) => c.productCount > 0).map((c) => ({ id: c.id, name: c.name, group: s.name, productCount: c.productCount })));

  return (
    <OrgShell org={me.organization} active="catalogs">
      <CatalogDetailView
        catalog={toCatalogView(catalog)}
        products={products}
        teams={teams.map((t) => ({ id: t.id.toString(), name: t.name }))}
        categories={categories}
        coupons={coupons.map(toCouponOption)}
        today={todayInIndia()}
      />
    </OrgShell>
  );
}
