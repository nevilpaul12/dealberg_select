"use client";

import { useMemo, useSyncExternalStore } from "react";

import { DEMO_OTP, demoUsers } from "@/data/users";
import { createLocalStore } from "@/lib/local-store";

// ---------- Accounts (any email can sign up) ----------

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const normalizeEmail = (email: string) => email.trim().toLowerCase();
export const isValidEmail = (email: string) => EMAIL_RE.test(normalizeEmail(email));

export type Account = { email: string; name: string };

// Accounts created in this browser (prototype stand-in for the backend user table).
const accounts = createLocalStore<Account[]>("dealberg-select-accounts", []);

/** Existing account for this email (demo shoppers or one created here), if any. */
export function findAccount(rawEmail: string): Account | undefined {
  const email = normalizeEmail(rawEmail);
  return demoUsers.find((u) => u.email === email) ?? accounts.get().find((a) => a.email === email);
}

export function createAccount(rawEmail: string, name: string): Account {
  const account = { email: normalizeEmail(rawEmail), name: name.trim() };
  accounts.update((all) => [...all.filter((a) => a.email !== account.email), account]);
  return account;
}

export const verifyOtp = (code: string) => code === DEMO_OTP;

export type Session = {
  email: string;
  name: string;
};

/** "ananya.iyer@gmail.com" → "an••••••@gmail.com" */
export function maskEmail(raw: string) {
  const [local = "", domain = ""] = normalizeEmail(raw).split("@");
  return `${local.slice(0, 2)}${"•".repeat(Math.max(2, local.length - 2))}@${domain}`;
}

// ---------- Session store (localStorage, with in-memory fallback) ----------

const KEY = "dealberg-select-session";
const EVENT = "dealberg-session-change";
let memory: string | null = null;

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return memory;
  }
}

function write(value: string | null) {
  memory = value;
  try {
    if (value === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, value);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

export const signIn = (session: Session) => write(JSON.stringify(session));
export const signOut = () => write(null);

export function useSession(): Session | null {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  return useMemo(() => {
    if (!raw) return null;
    try {
      const { email, name } = JSON.parse(raw) as Session;
      return email && name ? { email, name } : null;
    } catch {
      return null;
    }
  }, [raw]);
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
