"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";

import { useSessionStatus } from "@/lib/auth";
import { openLogin } from "@/lib/login-modal";

/** Only same-site paths: "/orders/x" yes, "//evil.com" or "https://…" no (open-redirect guard). */
const safePath = (p: string | null) => (p && p.startsWith("/") && !p.startsWith("//") ? p : null);

/**
 * Handles "/?login=1&next=/account" (set by src/proxy.ts): opens the login modal,
 * and once the user is signed in, continues to `next`.
 */
export function LoginRedirect() {
  const router = useRouter();
  const params = useSearchParams();
  const status = useSessionStatus();
  const wantsLogin = params.get("login") === "1";
  const next = safePath(params.get("next"));

  useEffect(() => {
    if (!wantsLogin || status === "loading") return;
    if (status === "authenticated") router.replace(next ?? "/");
    else openLogin();
  }, [wantsLogin, status, next, router]);

  return null;
}
