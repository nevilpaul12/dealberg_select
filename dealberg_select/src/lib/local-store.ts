"use client";

import { useSyncExternalStore } from "react";

/**
 * A tiny JSON store persisted to localStorage (falls back to memory when storage is blocked),
 * shared across components and tabs via useSyncExternalStore.
 */
export function createLocalStore<T>(key: string, fallback: T) {
  const event = `local-store:${key}`;
  let memory: string | null = null;
  let cachedRaw: string | null | undefined;
  let cachedValue: T = fallback;

  const readRaw = () => {
    try {
      return localStorage.getItem(key);
    } catch {
      return memory;
    }
  };

  const get = (): T => {
    const raw = readRaw();
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      try {
        cachedValue = raw ? (JSON.parse(raw) as T) : fallback;
      } catch {
        cachedValue = fallback;
      }
    }
    return cachedValue;
  };

  const set = (value: T) => {
    const raw = JSON.stringify(value);
    memory = raw;
    try {
      localStorage.setItem(key, raw);
    } catch {}
    window.dispatchEvent(new Event(event));
  };

  const update = (fn: (current: T) => T) => set(fn(get()));

  const subscribe = (onChange: () => void) => {
    window.addEventListener("storage", onChange);
    window.addEventListener(event, onChange);
    return () => {
      window.removeEventListener("storage", onChange);
      window.removeEventListener(event, onChange);
    };
  };

  const useValue = () => useSyncExternalStore(subscribe, get, () => fallback);

  return { get, set, update, useValue };
}

/** Same pattern for in-memory UI state (e.g. which modal is open). */
export function createMemoryStore<T>(initial: T) {
  let state = initial;
  const listeners = new Set<() => void>();
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  return {
    get: () => state,
    set: (next: T) => {
      state = next;
      listeners.forEach((l) => l());
    },
    useValue: () =>
      useSyncExternalStore(
        subscribe,
        () => state,
        () => initial
      ),
  };
}

export const newRef = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

const noopSubscribe = () => () => {};

/** False during SSR and hydration, true afterwards — for content that only exists in the browser. */
export const useHydrated = () =>
  useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );
