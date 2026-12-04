"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { useSessionStatus } from "@/lib/auth";

/**
 * Pages are rendered on the server with the viewer's own prices. When someone signs in or out
 * without leaving the page, ask the server to render it again.
 */
export function SessionRefresh() {
  const router = useRouter();
  const status = useSessionStatus();
  const previous = useRef(status);

  useEffect(() => {
    const before = previous.current;
    previous.current = status;
    // "loading" → anything is the first answer: the page was already rendered for that person.
    if (before !== "loading" && before !== status) router.refresh();
  }, [status, router]);

  return null;
}
