import type { PriceChallenge } from "@/lib/challenges";

// Demo: challenges the pricing team has already approved. Merged into the account's own
// challenges so they appear on any device for that user (prototype stand-in for the backend).
export const approvedDemoChallenges: PriceChallenge[] = [
  {
    id: "PC-RV7A2K",
    userEmail: "rahul.verma@ibm.com",
    productId: "e2",
    quantity: 20,
    ourUnitPrice: 3499,
    competitorUrl: "https://www.amazon.in/dp/B0EXAMPLE",
    competitorPrice: 3249,
    note: "Found it cheaper on another site",
    submittedAt: new Date("2026-11-09T10:15:00+05:30").getTime(),
    status: "approved",
    approvedPrice: 3249,
    approvedAt: new Date("2026-11-09T11:27:00+05:30").getTime(),
  },
];
