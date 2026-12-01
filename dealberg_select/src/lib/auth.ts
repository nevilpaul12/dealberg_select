"use client";

// Client-side session state, backed by the real API.
//
// The browser can't read the httpOnly session cookie, so "am I signed in?" is answered by
// asking the server: GET /api/auth/session → the user, or null for a guest.
// The answer lives in a small in-memory store that every component reads via useSession().
//
//   status "loading"        → we haven't asked yet (server render, first paint)
//   status "authenticated"  → session holds the user
//   status "guest"          → not signed in

import { useEffect } from "react";

import { api, type ApiOtpRequest, type ApiUser, setSessionExpiredHandler } from "@/lib/api";
import { createMemoryStore } from "@/lib/local-store";

// ---------- Helpers ----------

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const normalizeEmail = (email: string) => email.trim().toLowerCase();
export const isValidEmail = (email: string) => EMAIL_RE.test(normalizeEmail(email));

/** "ananya.iyer@gmail.com" → "an••••••@gmail.com" */
export function maskEmail(raw: string) {
  const [local = "", domain = ""] = normalizeEmail(raw).split("@");
  return `${local.slice(0, 2)}${"•".repeat(Math.max(2, local.length - 2))}@${domain}`;
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");

// ---------- Session store ----------

export type Session = ApiUser & { name: string };
export type SessionStatus = "loading" | "authenticated" | "guest";
type State = { status: SessionStatus; session: Session | null };

const toSession = (u: ApiUser): Session => ({ ...u, name: [u.firstName, u.lastName].filter(Boolean).join(" ") });

const store = createMemoryStore<State>({ status: "loading", session: null });
const listeners = new Set<(state: State) => void>();

function setState(next: State) {
  store.set(next);
  listeners.forEach((l) => l(next));
}

/** Other client modules (cart, addresses, orders) react to sign-in / sign-out through this. */
export function subscribeSession(listener: (state: State) => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getSessionState = () => store.get();

let loading: Promise<void> | null = null;

/** Ask the server who we are. Runs once per page load; call again to force a refresh. */
export function refreshSession() {
  loading = api<ApiUser | null>("/api/auth/session")
    .then((user) => setState(user ? { status: "authenticated", session: toSession(user) } : { status: "guest", session: null }))
    .catch(() => setState({ status: "guest", session: null })); // offline etc. — behave as signed out
  return loading;
}

function ensureLoaded() {
  if (!loading) void refreshSession();
}

/** The signed-in user, or null (also null while loading — check useSessionStatus() if that matters). */
export function useSession(): Session | null {
  useEffect(ensureLoaded, []);
  return store.useValue().session;
}

export function useSessionStatus(): SessionStatus {
  useEffect(ensureLoaded, []);
  return store.useValue().status;
}

// ---------- Actions ----------

/** Instant dummy login while OTP/JWT auth is commented out. */
export async function dummySignIn(input: { email: string; firstName?: string; lastName?: string }) {
  const user = await api<ApiUser>("/api/auth/dummy", { method: "POST", body: input });
  const session = toSession(user);
  setState({ status: "authenticated", session });
  return session;
}

/** Step 1: email → the server checks eligibility and sends a 6-digit code. */
export const requestLoginCode = (email: string) => api<ApiOtpRequest>("/api/auth/otp/request", { method: "POST", body: { email } });

/** Step 2: code (+ name the first time) → the server sets the session cookie and returns the user. */
export async function verifyLoginCode(input: { email: string; code: string; firstName?: string; lastName?: string }) {
  const user = await api<ApiUser>("/api/auth/otp/verify", { method: "POST", body: input });
  const session = toSession(user);
  setState({ status: "authenticated", session });
  return session;
}

export async function signOut() {
  try {
    await api("/api/auth/logout", { method: "POST" });
  } finally {
    setState({ status: "guest", session: null });
  }
}

/** PATCH /api/me — name, phone, gender, dob. */
export async function updateProfile(patch: Partial<Pick<ApiUser, "firstName" | "lastName" | "phone" | "gender">>) {
  const user = await api<ApiUser>("/api/me", { method: "PATCH", body: patch });
  setState({ status: "authenticated", session: toSession(user) });
  return user;
}

/** A request came back 401: the session expired or was revoked on the server. */
export function handleUnauthorized() {
  if (store.get().status === "authenticated") setState({ status: "guest", session: null });
}

setSessionExpiredHandler(handleUnauthorized);
