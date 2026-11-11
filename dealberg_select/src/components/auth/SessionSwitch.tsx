"use client";

import { useSession } from "@/lib/auth";
import { useHydrated } from "@/lib/local-store";

/**
 * Renders `member` for signed-in users and `guest` otherwise. Until the session is known
 * (it lives in the browser), the guest version holds the space invisibly so nothing jumps.
 */
export function SessionSwitch({ guest, member }: { guest: React.ReactNode; member: React.ReactNode }) {
  const hydrated = useHydrated();
  const session = useSession();
  if (!hydrated) {
    return (
      <div className="invisible" aria-hidden>
        {guest}
      </div>
    );
  }
  return <>{session ? member : guest}</>;
}
