"use client";

// The cart, in two modes:
//   guest     → kept in localStorage (no account yet), priced from the local catalogue
//   signed in → kept on the server (/api/cart); the server is the source of truth for prices,
//               stock and totals
// When a guest signs in, their local cart is merged into the server cart, then cleared.

import { useEffect, useMemo } from "react";

import { api, type ApiCart, ApiError, errorMessage } from "@/lib/api";
import { getSessionState, handleUnauthorized, subscribeSession, useSessionStatus } from "@/lib/auth";
import { fromServerCart, type ProductSnapshot, snapshotOf, type Summary, type SummaryLine, summarize } from "@/lib/cart-summary";
import { createLocalStore, createMemoryStore } from "@/lib/local-store";
import { showToast } from "@/lib/toast";
import type { Product } from "@/types";

type GuestLine = { product: ProductSnapshot; qty: number };

// v2: lines now carry a product snapshot (catalogue comes from the products API).
const guestCart = createLocalStore<GuestLine[]>("dealberg-select-cart-v2", []);
const serverCart = createMemoryStore<ApiCart | null>(null);

export type CartView = {
  /** False until we know which cart to show (session check / first server fetch). */
  ready: boolean;
  mode: "guest" | "server";
  summary: Summary;
  /** Server carts can contain lines that are no longer buyable; checkout is blocked until fixed. */
  canCheckout: boolean;
};

const EMPTY = summarize([]);

export function useCart(): CartView {
  const status = useSessionStatus();
  const guest = guestCart.useValue();
  const server = serverCart.useValue();
  // Safety net: signed in but no cart loaded yet (e.g. this module loaded after sign-in).
  useEffect(() => {
    if (status === "authenticated" && !serverCart.get()) void reloadCart();
  }, [status]);
  return useMemo(() => {
    if (status === "loading") return { ready: false, mode: "guest", summary: EMPTY, canCheckout: false };
    if (status === "guest") {
      const summary = summarize(guest);
      return { ready: true, mode: "guest", summary, canCheckout: summary.lines.length > 0 };
    }
    if (!server) return { ready: false, mode: "server", summary: EMPTY, canCheckout: false };
    return { ready: true, mode: "server", summary: fromServerCart(server), canCheckout: server.canCheckout };
  }, [status, guest, server]);
}

const signedIn = () => getSessionState().status === "authenticated";

/** Run a server cart request; on success store the returned cart. Returns whether it worked. */
async function serverCall(path: string, method: "GET" | "POST" | "PATCH" | "DELETE", body?: unknown) {
  try {
    serverCart.set(await api<ApiCart>(path, { method, body }));
    return true;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) handleUnauthorized();
    showToast(errorMessage(err));
    return false;
  }
}

let reloading: Promise<boolean> | null = null;
/** Fetch the server cart (concurrent calls share one request). */
export function reloadCart() {
  reloading ??= serverCall("/api/cart", "GET").finally(() => (reloading = null));
  return reloading;
}

// ---------- Actions (each returns true on success) ----------

export async function addToCart(product: Product, qty: number) {
  if (signedIn()) return serverCall("/api/cart", "POST", { productId: product.id, quantity: qty });
  guestCart.update((lines) => {
    const existing = lines.find((l) => l.product.id === product.id);
    return existing
      ? lines.map((l) => (l.product.id === product.id ? { ...l, qty: Math.min(99, l.qty + qty) } : l))
      : [...lines, { product: snapshotOf(product), qty }];
  });
  return true;
}

export async function setCartQty(line: SummaryLine, qty: number) {
  if (signedIn()) return serverCall(`/api/cart/${line.productId}`, "PATCH", { quantity: qty });
  guestCart.update((lines) => lines.map((l) => (l.product.id === line.productId ? { ...l, qty } : l)));
  return true;
}

export async function removeFromCart(line: SummaryLine) {
  if (signedIn()) return serverCall(`/api/cart/${line.productId}`, "DELETE");
  guestCart.update((lines) => lines.filter((l) => l.product.id !== line.productId));
  return true;
}

export async function clearCart() {
  if (signedIn()) return serverCall("/api/cart", "DELETE");
  guestCart.set([]);
  return true;
}

// ---------- Sign-in / sign-out ----------

/** Move the guest's lines into the server cart (best effort: e.g. out-of-stock lines are skipped). */
async function mergeGuestCart() {
  const lines = guestCart.get();
  let skipped = 0;
  for (const line of lines) {
    try {
      await api("/api/cart", { method: "POST", body: { productId: line.product.id, quantity: line.qty } });
    } catch {
      skipped++;
    }
  }
  guestCart.set([]);
  if (skipped) showToast(`${skipped} item${skipped > 1 ? "s" : ""} from your cart couldn't be added (unavailable or out of stock).`, "info");
}

if (typeof window !== "undefined") {
  let lastUserId: string | null = null;
  subscribeSession(async ({ status, session }) => {
    if (status === "authenticated" && session && session.id !== lastUserId) {
      lastUserId = session.id;
      serverCart.set(null);
      if (guestCart.get().length) await mergeGuestCart();
      await reloadCart();
    } else if (status === "guest") {
      lastUserId = null;
      serverCart.set(null);
    }
  });
}
