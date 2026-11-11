"use client";

import { Building2, Sparkles } from "lucide-react";

import { organisationFor } from "@/data/organisations";
import { useSession } from "@/lib/auth";
import { useHydrated } from "@/lib/local-store";
import { cn } from "@/lib/utils";

/** Hero card telling a signed-in shopper why they see these prices. Renders nothing for guests. */
export function MemberPricingNote({ className }: { className?: string }) {
  const hydrated = useHydrated();
  const session = useSession();
  if (!hydrated || !session) return null;
  const org = organisationFor(session.email);

  return (
    <div
      className={cn(
        "flex max-w-xl items-start gap-3.5 rounded-2xl border border-line bg-white/80 p-4 shadow-[0_8px_24px_-16px_rgba(0,0,0,0.25)] backdrop-blur",
        className
      )}
      role="status"
    >
      <span
        className={cn(
          "grid size-11 shrink-0 place-items-center rounded-xl font-heading text-sm font-bold",
          org ? "bg-ink text-white" : "bg-surface text-ink/70 ring-1 ring-line"
        )}
        aria-hidden
      >
        {org ? org.name.slice(0, 3).toUpperCase() : <Sparkles className="size-5" />}
      </span>
      <div className="min-w-0">
        {org ? (
          <>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-ink">
              You&apos;re seeing {org.name} member prices
            </p>
            <p className="mt-0.5 text-sm text-ink/55">
              Because you&apos;re signed in as <span className="font-medium text-ink/75">{session.email}</span>, part of{" "}
              <span className="inline-flex items-center gap-1 font-medium text-ink/75">
                <Building2 className="size-3.5" /> {org.name}
              </span>
              .
            </p>
          </>
        ) : (
          <>
            <p className="text-sm font-semibold text-ink">You&apos;re seeing DealBerg member prices</p>
            <p className="mt-0.5 text-sm text-ink/55">
              Signed in as <span className="font-medium text-ink/75">{session.email}</span>. Use your work email to unlock
              your organisation&apos;s prices, if it&apos;s a DealBerg partner.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

/** Small inline label for price boxes, e.g. "IBM member price". */
export function MemberPriceTag({ className }: { className?: string }) {
  const hydrated = useHydrated();
  const session = useSession();
  const org = organisationFor(session?.email);
  if (!hydrated || !org) return null;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-[11px] font-semibold text-white", className)}>
      <Building2 className="size-3" /> {org.name} member price
    </span>
  );
}
