import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ProductOffer } from "@/types";

/** The ticket: what someone saves with an offer, and where it comes from. `detailed` adds who pays and how many units are left. */
export function OfferTag({ offer, price, detailed, className }: { offer: ProductOffer; price: number; detailed?: boolean; className?: string }) {
  return (
    <div className={className}>
      <p className={cn("flex w-fit max-w-full items-stretch bg-ink text-white ticket", detailed ? "[--notch:8.5rem]" : "[--notch:5rem] [--r:5px]")}>
        <span className={cn("price shrink-0 text-center font-extrabold", detailed ? "w-[8.5rem] px-3 py-2.5 text-lg" : "w-20 px-1.5 py-1.5 text-sm")}>{formatINR(offer.listPrice - price)} off</span>
        <span className="ticket-tear w-0.5 shrink-0 text-white/60" aria-hidden />
        <span className={cn("min-w-0 self-center truncate font-semibold", detailed ? "px-4 text-base" : "px-2 text-sm")}>{offer.name}</span>
      </p>
      {detailed && (
        <p className="mt-2 text-sm text-ink/75">
          {offer.payer === "COMPANY" ? "Your company pays this part of the price." : "A DealBerg offer."} Usual member price {formatINR(offer.listPrice)}.
          {offer.left !== null && ` You can buy ${offer.left} more at this price.`}
        </p>
      )}
    </div>
  );
}
