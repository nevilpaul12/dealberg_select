"use client";

import { useSessionStatus } from "@/lib/auth";

/**
 * Renders `member` for signed-in users and `guest` otherwise. Until the server has answered
 * "who is this?" (GET /api/me), the guest version holds the space invisibly so nothing jumps.
 */
export function SessionSwitch({ guest, member }: { guest: React.ReactNode; member: React.ReactNode }) {
  const status = useSessionStatus();
  if (status === "loading") {
    return (
      <div className="invisible" aria-hidden>
        {guest}
      </div>
    );
  }
  return <>{status === "authenticated" ? member : guest}</>;
}
