import { formatINR } from "@/lib/format";
import type { MyCatalog } from "@/server/services/my-catalogs";

const PERIOD = { MONTH: "this month", QUARTER: "this quarter", HALF_YEAR: "this half-year", YEAR: "this year" } as const;

/** "10% off. Until 31 Dec 2026. You can buy 2 more this month" */
export function catalogText({ discountPercent, coupon, endsOn, limit }: MyCatalog) {
  const parts: string[] = [];
  if (discountPercent) parts.push(`${discountPercent.toNumber()}% off`);
  if (coupon) {
    const max = coupon.maxDiscount ? `, up to ${formatINR(coupon.maxDiscount.toNumber())}` : "";
    const min = coupon.minTotal ? ` on orders from ${formatINR(coupon.minTotal.toNumber())}` : "";
    parts.push(`Use code ${coupon.code} at checkout for ${coupon.discountPercent.toNumber()}% off${max}${min}`);
  }
  if (endsOn) parts.push(`Until ${new Date(`${endsOn}T00:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}`);
  if (limit) parts.push(limit.left > 0 ? `You can buy ${limit.left} more ${PERIOD[limit.period]}` : `You've reached your limit for ${PERIOD[limit.period]}`);
  return parts.join(". ");
}
