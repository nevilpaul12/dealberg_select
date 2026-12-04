"use client";

// Shows its children only to people who can raise price challenges (not DealBerg staff).
// A tiny Client Component so Server Components (footer, home page) can use it too.
import { useCanChallenge } from "@/lib/challenges";

export function ChallengeOnly({ children }: { children: React.ReactNode }) {
  return useCanChallenge() ? children : null;
}
