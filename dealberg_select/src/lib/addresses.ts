"use client";

// Saved delivery addresses — stored on the server (/api/addresses), loaded after sign-in.

import { useEffect } from "react";

import { api, type ApiAddress, type ApiAddressType } from "@/lib/api";
import { getSessionState, subscribeSession, useSessionStatus } from "@/lib/auth";
import { createMemoryStore } from "@/lib/local-store";

/** The shape the address form edits. */
export type Address = {
  label: "Home" | "Work" | "Other";
  /** Recipient's full name. */
  contactName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
};

export type SavedAddress = Address & { id: string; isDefault: boolean };

export const emptyAddress = (contactName = ""): Address => ({
  label: "Home",
  contactName,
  phone: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  pincode: "",
});

export const formatAddress = (a: Pick<Address, "line1" | "line2" | "city" | "state" | "pincode">) =>
  [a.line1, a.line2, `${a.city}, ${a.state} ${a.pincode}`].filter((x) => x.trim()).join(", ");

// ---------- Mapping between the form and the API ----------

const LABEL_TO_TYPE: Record<Address["label"], ApiAddressType> = { Home: "HOME", Work: "WORK", Other: "OTHER" };
const TYPE_TO_LABEL: Record<ApiAddressType, Address["label"]> = { HOME: "Home", WORK: "Work", OTHER: "Other", BILLING: "Other" };

export const fromApiAddress = (a: ApiAddress): SavedAddress => ({
  id: a.id,
  isDefault: a.isDefault,
  label: TYPE_TO_LABEL[a.type],
  contactName: a.contactName ?? "",
  phone: a.contactPhone ?? "",
  line1: a.line1,
  line2: a.line2 ?? "",
  city: a.city,
  state: a.state,
  pincode: a.pincode,
});

const toApiAddress = (a: Address) => ({
  type: LABEL_TO_TYPE[a.label],
  contactName: a.contactName.trim(),
  contactPhone: a.phone.trim(),
  line1: a.line1.trim(),
  line2: a.line2.trim() || null,
  city: a.city.trim(),
  state: a.state,
  pincode: a.pincode.trim(),
});

// ---------- Store ----------

const store = createMemoryStore<SavedAddress[] | null>(null);

// `version` goes up on every change. A response is only stored if no change happened while it
// was in flight — otherwise a list fetched BEFORE a delete could land AFTER it and resurrect it.
let version = 0;
let inflight: { version: number; promise: Promise<void> } | null = null;
function load() {
  if (inflight?.version === version) return inflight.promise;
  const v = version;
  const promise = api<ApiAddress[]>("/api/addresses")
    .then((list) => {
      if (v === version) store.set(list.map(fromApiAddress));
    })
    .finally(() => {
      if (inflight?.promise === promise) inflight = null;
    });
  inflight = { version: v, promise };
  return promise;
}

/** Forget the list after a change; useAddresses() fetches a fresh one. */
function invalidate() {
  version++;
  store.set(null);
}

/** The signed-in user's addresses, default first (empty while loading or signed out). */
export function useAddresses(): SavedAddress[] {
  const status = useSessionStatus();
  const list = store.useValue();
  useEffect(() => {
    if (status === "authenticated" && list === null) void load().catch(() => {});
  }, [status, list]);
  return list ?? [];
}

export async function saveAddress(address: Address, opts: { isDefault?: boolean } = {}) {
  const saved = fromApiAddress(await api<ApiAddress>("/api/addresses", { method: "POST", body: { ...toApiAddress(address), isDefault: opts.isDefault } }));
  invalidate();
  return saved;
}

export async function deleteAddress(id: string) {
  await api(`/api/addresses/${id}`, { method: "DELETE" });
  invalidate();
}

export async function setDefaultAddress(id: string) {
  await api(`/api/addresses/${id}/default`, { method: "POST" });
  invalidate();
}

if (typeof window !== "undefined") {
  // Different user (or signed out) → forget the old list; useAddresses() reloads it.
  let lastUserId: string | null = getSessionState().session?.id ?? null;
  subscribeSession(({ session }) => {
    if ((session?.id ?? null) !== lastUserId) invalidate();
    lastUserId = session?.id ?? null;
  });
}
