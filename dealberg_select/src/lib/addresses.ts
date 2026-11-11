"use client";

import { useMemo } from "react";

import { createLocalStore, newRef } from "@/lib/local-store";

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

export type SavedAddress = Address & { id: string; userEmail: string; savedAt: number };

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

const store = createLocalStore<SavedAddress[]>("dealberg-select-addresses", []);

const sameAddress = (a: Address, b: Address) =>
  (["line1", "line2", "city", "state", "pincode", "contactName", "phone"] as const).every(
    (k) => a[k].trim().toLowerCase() === b[k].trim().toLowerCase()
  );

/** Saves an address for the user (skips exact duplicates) and returns the stored copy. */
export function saveAddress(userEmail: string, address: Address): SavedAddress {
  const existing = store.get().find((a) => a.userEmail === userEmail && sameAddress(a, address));
  if (existing) return existing;
  const saved: SavedAddress = { ...address, id: newRef("AD"), userEmail, savedAt: Date.now() };
  store.update((all) => [saved, ...all]);
  return saved;
}

export const deleteAddress = (id: string) => store.update((all) => all.filter((a) => a.id !== id));

export function useAddresses(userEmail: string | undefined) {
  const all = store.useValue();
  return useMemo(() => (userEmail ? all.filter((a) => a.userEmail === userEmail) : []), [all, userEmail]);
}

export const formatAddress = (a: Address) =>
  [a.line1, a.line2, `${a.city}, ${a.state} ${a.pincode}`].filter((x) => x.trim()).join(", ");
