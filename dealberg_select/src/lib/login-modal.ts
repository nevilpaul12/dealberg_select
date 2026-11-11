"use client";

import { useSyncExternalStore } from "react";

// Global open/close state for the login modal, so any button on any page can open it.
type State = { open: boolean; session: number };

const SERVER_STATE: State = { open: false, session: 0 };
let state: State = SERVER_STATE;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());

/** Each open gets a new `session` number so the flow restarts from the email step. */
export function openLogin() {
  state = { open: true, session: state.session + 1 };
  emit();
}

export function closeLogin() {
  state = { ...state, open: false };
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useLoginModal() {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => SERVER_STATE
  );
}
