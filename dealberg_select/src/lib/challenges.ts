"use client";

import { useMemo } from "react";

import { createLocalStore, newRef } from "@/lib/local-store";

export const APPROVAL_WINDOW_MS = 2 * 60 * 60 * 1000;

export type PriceChallenge = {
  id: string;
  userEmail: string;
  productId: string;
  /** Snapshot of the product when the challenge was raised (catalogue lives in the products API). */
  productName?: string;
  productImage?: string | null;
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
    return all.filter((c) => c.userEmail === userEmail).sort((a, b) => b.submittedAt - a.submittedAt);
  }, [all, userEmail]);
}

export const siteName = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};
