"use client";

import { useMemo } from "react";

import { approvedDemoChallenges } from "@/data/demo-challenges";
import { useSession } from "@/lib/auth";
import { createLocalStore, newRef } from "@/lib/local-store";

export const APPROVAL_WINDOW_MS = 2 * 60 * 60 * 1000;

export type PriceChallenge = {
  id: string;
  userEmail: string;
  productId: string;
  quantity: number;
  /** Our unit price for that quantity when the challenge was raised. */
  ourUnitPrice: number;
  competitorUrl?: string;
  competitorPrice?: number;
  note?: string;
  submittedAt: number;
  status: "under-review" | "withdrawn" | "approved";
  /** Price per item agreed by the pricing team (approved challenges only). */
  approvedPrice?: number;
  approvedAt?: number;
};

const store = createLocalStore<PriceChallenge[]>("dealberg-select-challenges", []);

export function submitChallenge(input: Omit<PriceChallenge, "id" | "submittedAt" | "status">): PriceChallenge {
  const challenge: PriceChallenge = {
    ...input,
    id: newRef("PC"),
    submittedAt: Date.now(),
    status: "under-review",
  };
  store.update((all) => [challenge, ...all]);
  return challenge;
}

export const withdrawChallenge = (id: string) =>
  store.update((all) => all.map((c) => (c.id === id ? { ...c, status: "withdrawn" } : c)));

export function useChallenges(userEmail: string | undefined) {
  const all = store.useValue();
  return useMemo(() => {
    if (!userEmail) return [];
    const mine = all.filter((c) => c.userEmail === userEmail);
    const demo = approvedDemoChallenges.filter((c) => c.userEmail === userEmail && !mine.some((m) => m.id === c.id));
    return [...mine, ...demo].sort((a, b) => b.submittedAt - a.submittedAt);
  }, [all, userEmail]);
}

/** Approved price per item by product id, for the signed-in user (latest approval wins). */
export function useApprovedPrices(): Record<string, number> {
  const session = useSession();
  const challenges = useChallenges(session?.email);
  return useMemo(() => {
    const map: Record<string, number> = {};
    [...challenges]
      .filter((c) => c.status === "approved" && c.approvedPrice)
      .sort((a, b) => (a.approvedAt ?? 0) - (b.approvedAt ?? 0))
      .forEach((c) => (map[c.productId] = c.approvedPrice!));
    return map;
  }, [challenges]);
}

export const siteName = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};
