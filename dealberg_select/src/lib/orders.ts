"use client";

import { useMemo } from "react";

import type { Address } from "@/lib/addresses";
import { createLocalStore, newRef } from "@/lib/local-store";

export type OrderLine = { productId: string; qty: number; unitPrice: number };

export type PaymentMethod = "upi" | "card" | "cod";

export const PAYMENT_METHODS: Record<PaymentMethod, { title: string; text: string }> = {
  upi: { title: "UPI", text: "Pay with any UPI app — GPay, PhonePe, Paytm." },
  card: { title: "Credit / Debit card", text: "Visa, Mastercard, RuPay and Amex." },
  cod: { title: "Cash on delivery", text: "Pay in cash or UPI when your order arrives." },
};

/** Orders placed before the switch to consumer payments may carry an old method. */
export const paymentLabel = (m?: string) => (m && m in PAYMENT_METHODS ? PAYMENT_METHODS[m as PaymentMethod].title : "Payment on delivery");

export type OrderRequest = {
  id: string;
  userEmail: string;
  lines: OrderLine[];
  subtotal: number;
  delivery?: number;
  total?: number;
  shippingAddress?: Address;
  billingAddress?: Address;
  billingSameAsShipping?: boolean;
  paymentMethod?: PaymentMethod;
  poNumber?: string;
  notes?: string;
  placedAt: number;
};

const store = createLocalStore<OrderRequest[]>("dealberg-select-orders", []);

export function placeOrder(order: Omit<OrderRequest, "id" | "placedAt">): OrderRequest {
  const saved: OrderRequest = { ...order, id: newRef("DBS"), placedAt: Date.now() };
  store.update((all) => [saved, ...all]);
  return saved;
}

export function useOrders(userEmail: string | undefined) {
  const all = store.useValue();
  return useMemo(() => (userEmail ? all.filter((o) => o.userEmail === userEmail) : []), [all, userEmail]);
}
