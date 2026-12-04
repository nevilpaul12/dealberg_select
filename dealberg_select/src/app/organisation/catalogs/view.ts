// Server → browser: BigInt ids become strings.
import type { CatalogView, CouponOption } from "@/components/organisation/CatalogsView";
import type { listCoupons } from "@/server/services/coupon";
import type { listCatalogs } from "@/server/services/offer-catalog";

type Dto = Awaited<ReturnType<typeof listCatalogs>>[number];

export const toCatalogView = (c: Dto): CatalogView => ({
  id: c.id.toString(),
  name: c.name,
  description: c.description,
  startsOn: c.startsOn,
  endsOn: c.endsOn,
  isActive: c.isActive,
  status: c.status,
  limit: c.limit,
  cashback: c.cashback,
  benefit: { type: c.benefit.type, percent: c.benefit.percent, coupon: c.benefit.coupon && { ...c.benefit.coupon, id: c.benefit.coupon.id.toString() } },
  everyone: c.audience.everyone,
  teams: c.audience.teams.map((t) => ({ id: t.id.toString(), name: t.name })),
  people: c.audience.users.map((u) => ({ id: u.id.toString(), name: [u.firstName, u.lastName].filter(Boolean).join(" ") })),
  productCount: c.productCount,
});

export const toCouponOption = (c: Awaited<ReturnType<typeof listCoupons>>[number]): CouponOption => ({ id: c.id.toString(), name: c.name, code: c.code, status: c.status });

/** Today in India, from the server, so it matches the rule the API applies. */
export const todayInIndia = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
