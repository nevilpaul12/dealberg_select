"use client";

// Orders — placed and read through the API. Totals, prices and stock are decided by the server.

import { useEffect, useState } from "react";

import { api, apiRaw, ApiError, type ApiOrder, type ApiOrderStatus, type ApiPaymentMethod } from "@/lib/api";
import { fromApiAddress, type SavedAddress } from "@/lib/addresses";
import { subscribeSession, useSessionStatus } from "@/lib/auth";
import { reloadCart } from "@/lib/cart";
import { createMemoryStore } from "@/lib/local-store";

export type PaymentMethod = "upi" | "card" | "cod";

export const PAYMENT_METHODS: Record<PaymentMethod, { title: string; text: string }> = {
  upi: { title: "UPI", text: "Pay with any UPI app — GPay, PhonePe, Paytm." },
  card: { title: "Credit / Debit card", text: "Visa, Mastercard, RuPay and Amex." },
  cod: { title: "Cash on delivery", text: "Pay in cash or UPI when your order arrives." },
};

const TO_API: Record<PaymentMethod, ApiPaymentMethod> = { upi: "UPI", card: "CARD", cod: "COD" };
const FROM_API: Record<ApiPaymentMethod, PaymentMethod> = { UPI: "upi", CARD: "card", COD: "cod" };

export const paymentLabel = (m?: string) => (m && m in PAYMENT_METHODS ? PAYMENT_METHODS[m as PaymentMethod].title : "Payment on delivery");

/** How each backend status reads to a shopper. `tone` matches <StatusBadge>. */
export const ORDER_STATUS: Record<ApiOrderStatus, { label: string; tone: "pending" | "success" | "info" | "muted"; live?: boolean }> = {
  PENDING: { label: "Awaiting confirmation", tone: "info", live: true },
  CONFIRMED: { label: "Confirmed", tone: "success" },
  PROCESSING: { label: "Being packed", tone: "pending", live: true },
  SHIPPED: { label: "Shipped", tone: "pending", live: true },
  DELIVERED: { label: "Delivered", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "muted" },
  RETURNED: { label: "Returned", tone: "muted" },
};

/** Customers can cancel until packing starts (same rule as the server). */
export const canCancel = (o: Order) => o.status === "PENDING" || o.status === "CONFIRMED";

export type OrderLine = {
  productId: string;
  name: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  image: string | null;
  /** MRP when the order was placed (used for "saved vs MRP"). */
  mrp: number | null;
};

export type Order = {
  /** The order number shown to people and used in URLs: DBS-20261123-7KQ2M */
  id: string;
  status: ApiOrderStatus;
  paymentStatus: ApiOrder["paymentStatus"];
  paymentMethod: PaymentMethod;
  placedAt: number;
  lines: OrderLine[];
  subtotal: number;
  delivery: number;
  total: number;
  taxAmount: number;
  shippingAddress?: SavedAddress;
  notes?: string;
  userEmail?: string;
};

export function fromApiOrder(o: ApiOrder): Order {
  return {
    id: o.orderNumber,
    status: o.status,
    paymentStatus: o.paymentStatus,
    paymentMethod: FROM_API[o.paymentMethod],
    placedAt: new Date(o.placedAt).getTime(),
    lines: o.items.map((i) => ({
      productId: i.productId,
      name: i.productName,
      qty: i.quantity,
      unitPrice: Number(i.unitPrice),
      lineTotal: Number(i.totalPrice),
      image: i.imageUrl,
      mrp: i.unitMrp === null ? null : Number(i.unitMrp),
    })),
    subtotal: Number(o.subTotal),
    delivery: Number(o.shippingCharge),
    total: Number(o.totalAmount),
    taxAmount: Number(o.taxAmount),
    shippingAddress: o.shippingAddress && fromApiAddress(o.shippingAddress),
    notes: o.notes ?? undefined,
    userEmail: o.user?.email,
  };
}

// ---------- My orders (list) ----------

const store = createMemoryStore<Order[] | null>(null);

// Same versioning as addresses.ts: a list fetched before a change never overwrites a newer one.
let version = 0;
let inflight: { version: number; promise: Promise<void> } | null = null;
function loadOrders() {
  if (inflight?.version === version) return inflight.promise;
  const v = version;
  const promise = apiRaw<ApiOrder[]>("/api/orders?limit=100")
    .then(({ data }) => {
      if (v === version) store.set(data.map(fromApiOrder));
    })
    .finally(() => {
      if (inflight?.promise === promise) inflight = null;
    });
  inflight = { version: v, promise };
  return promise;
}

function invalidate() {
  version++;
  store.set(null);
}

/** The signed-in user's orders, newest first (empty while loading or signed out). */
export function useOrders(): Order[] {
  const status = useSessionStatus();
  const list = store.useValue();
  // Reload whenever the list was cleared (sign-in, new order, cancellation).
  useEffect(() => {
    if (status === "authenticated" && list === null) void loadOrders().catch(() => {});
  }, [status, list]);
  return list ?? [];
}

if (typeof window !== "undefined") {
  let lastUserId: string | null = null;
  subscribeSession(({ session }) => {
    if ((session?.id ?? null) !== lastUserId) invalidate();
    lastUserId = session?.id ?? null;
  });
}

// ---------- One order ----------

export type OrderState = { status: "loading" } | { status: "ready"; order: Order } | { status: "missing" };

/** Fetch one order by its number. `reload` refetches (e.g. after cancelling). */
export function useOrder(orderNumber: string) {
  const sessionStatus = useSessionStatus();
  const [state, setState] = useState<OrderState>({ status: "loading" });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (sessionStatus !== "authenticated") return;
    const ctrl = new AbortController();
    api<ApiOrder>(`/api/orders/${encodeURIComponent(orderNumber)}`, { signal: ctrl.signal })
      .then((o) => setState({ status: "ready", order: fromApiOrder(o) }))
      .catch((err) => {
        if (err instanceof ApiError) setState({ status: "missing" });
      });
    return () => ctrl.abort();
  }, [orderNumber, sessionStatus, version]);

  // Signed out → there's nothing to fetch; derive that instead of storing it.
  const shown: OrderState = sessionStatus === "guest" ? { status: "missing" } : state;
  return { state: shown, reload: () => setVersion((v) => v + 1) };
}

// ---------- Actions ----------

export async function placeOrder(input: {
  shippingAddressId: string;
  paymentMethod: PaymentMethod;
  notes?: string;
  /** "Buy now": order these instead of the cart (cart is left untouched). */
  buyNow?: { productId: string; qty: number };
}): Promise<Order> {
  const order = await api<ApiOrder>("/api/orders", {
    method: "POST",
    body: {
      shippingAddressId: input.shippingAddressId,
      paymentMethod: TO_API[input.paymentMethod],
      notes: input.notes,
      items: input.buyNow ? [{ productId: input.buyNow.productId, quantity: input.buyNow.qty }] : undefined,
    },
  });
  invalidate(); // order history changed
  if (!input.buyNow) void reloadCart(); // the server emptied the cart
  return fromApiOrder(order);
}

export async function cancelOrder(orderNumber: string) {
  const order = await api<ApiOrder>(`/api/orders/${encodeURIComponent(orderNumber)}/cancel`, { method: "POST" });
  invalidate();
  return fromApiOrder(order);
}
