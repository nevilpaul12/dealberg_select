"use client";

// Price challenges — raised and read through the API (/api/challenges). DealBerg's pricing team answers.

import { useEffect, useMemo } from "react";

import { api, type ApiChallenge, apiRaw } from "@/lib/api";
import { subscribeSession, useSession, useSessionStatus } from "@/lib/auth";
import { createMemoryStore } from "@/lib/local-store";

export type ChallengeStatus = "under-review" | "approved" | "expired" | "rejected" | "withdrawn";

export type PriceChallenge = {
  id: string;
  /** Shown to people: "PC-12". */
  ref: string;
  productId: string;
  productName: string;
  productImage: string | null;
  quantity: number;
  /** What the person would have paid per unit when the challenge was raised. */
  ourUnitPrice: number;
  competitorUrl: string;
  submittedAt: number;
  dueAt: number;
  status: ChallengeStatus;
  approvedPrice?: number;
  validUntil?: number;
  answeredAt?: number;
  rejectReason?: string;
};

const STATUS: Record<ApiChallenge["status"], ChallengeStatus> = { SUBMITTED: "under-review", APPROVED: "approved", REJECTED: "rejected", WITHDRAWN: "withdrawn" };
const ms = (iso: string | null) => (iso ? new Date(iso).getTime() : undefined);

const fromApi = (c: ApiChallenge): PriceChallenge => ({
  id: c.id,
  ref: `PC-${c.id}`,
  productId: c.productId,
  productName: c.productName,
  productImage: c.imageUrl,
  quantity: c.quantity,
  ourUnitPrice: Number(c.ourUnitPrice),
  competitorUrl: c.competitorUrl,
  submittedAt: ms(c.createdAt)!,
  dueAt: ms(c.slaDueAt)!,
  status: c.expired ? "expired" : STATUS[c.status],
  approvedPrice: c.approvedPrice === null ? undefined : Number(c.approvedPrice),
  validUntil: ms(c.offerValidUntil),
  answeredAt: ms(c.respondedAt),
  rejectReason: c.rejectReason ?? undefined,
});

const store = createMemoryStore<PriceChallenge[] | null>(null);
const NONE: PriceChallenge[] = [];

let loading: Promise<void> | null = null;
function load() {
  loading ??= apiRaw<ApiChallenge[]>("/api/challenges?limit=100")
    .then(({ data }) => store.set(data.map(fromApi)))
    .catch(() => {}) // the list just stays empty; submitting shows its own errors
    .finally(() => (loading = null));
  return loading;
}

if (typeof window !== "undefined") {
  let lastUserId: string | null = null;
  subscribeSession(({ session }) => {
    if ((session?.id ?? null) !== lastUserId) store.set(null);
    lastUserId = session?.id ?? null;
  });
}

/** The signed-in user's challenges, newest first (empty while loading or signed out). */
export function useChallenges(): PriceChallenge[] {
  const status = useSessionStatus();
  const canChallenge = useCanChallenge();
  const list = store.useValue();
  useEffect(() => {
    // Always refetch: the pricing team may have answered. Never for DealBerg staff: for them the
    // API returns everyone's challenges (the admin app's queue), which don't belong in a shopper's view.
    if (status === "authenticated" && canChallenge) void load();
  }, [status, canChallenge]);
  return useMemo(() => (canChallenge ? (list ?? NONE) : NONE), [list, canChallenge]);
}

/**
 * Whether this person can raise price challenges: everyone except DealBerg staff (SUPER_ADMIN),
 * who answer them in the separate admin app. Guests see the feature and are asked to log in.
 */
export function useCanChallenge() {
  return useSession()?.role !== "SUPER_ADMIN";
}

export async function submitChallenge(input: { productId: string; quantity: number; competitorUrl: string }): Promise<PriceChallenge> {
  const challenge = fromApi(await api<ApiChallenge>("/api/challenges", { method: "POST", body: input }));
  store.set([challenge, ...(store.get() ?? [])]);
  return challenge;
}

export async function withdrawChallenge(id: string) {
  const updated = fromApi(await api<ApiChallenge>(`/api/challenges/${id}/withdraw`, { method: "POST" }));
  store.set((store.get() ?? []).map((c) => (c.id === id ? updated : c)));
}

export const siteName = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};
