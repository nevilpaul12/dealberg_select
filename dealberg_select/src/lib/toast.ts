"use client";

import { createMemoryStore } from "@/lib/local-store";

// Minimal app-wide toast: one message at a time, auto-dismissed. Rendered by <Toaster />.

export type Toast = { id: number; message: string; tone: "error" | "info" };

const store = createMemoryStore<Toast | null>(null);
let timer: number | undefined;

export const useToast = store.useValue;

export function showToast(message: string, tone: Toast["tone"] = "error") {
  window.clearTimeout(timer);
  store.set({ id: Date.now(), message, tone });
  timer = window.setTimeout(() => store.set(null), 4000);
}

export const dismissToast = () => store.set(null);
