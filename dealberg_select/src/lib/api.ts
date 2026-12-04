// Browser-side client for our own /api routes, plus the JSON shapes they return.
//
// Every response is either { data, meta? } or { error: { code, message, details? } }.
// api() unwraps `data`, or throws an ApiError, so callers can just:
//
//   try { const cart = await api<ApiCart>("/api/cart"); }
//   catch (e) { if (e instanceof ApiError && e.status === 401) ... }
//
// Auth uses httpOnly cookies. When the 15-minute access token runs out, a request gets a 401,
// we refresh once (shared by all requests waiting on it) and retry.

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

type Options = { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown; signal?: AbortSignal };

let onSessionExpired: (() => void) | null = null;

/** Registered by src/lib/auth.ts so a 401 signs the client out without a circular import. */
export function setSessionExpiredHandler(handler: () => void) {
  onSessionExpired = handler;
}

let refreshInFlight: Promise<boolean> | null = null;

function refreshAccessToken(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = fetch("/api/auth/refresh", { method: "POST", credentials: "same-origin" })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

async function sendRequest(path: string, { method = "GET", body, signal }: Options): Promise<Response> {
  try {
    return await fetch(path, {
      method,
      signal,
      credentials: "same-origin",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    throw new ApiError(0, "NETWORK_ERROR", "Can't reach DealBerg right now. Check your connection and try again.");
  }
}

export async function api<T>(path: string, { method = "GET", body, signal }: Options = {}): Promise<T> {
  const res = await apiRaw<T>(path, { method, body, signal });
  return res.data;
}

/** Like api() but also returns `meta` (pagination). */
export async function apiRaw<T>(path: string, opts: Options = {}): Promise<{ data: T; meta?: PageMeta }> {
  let res = await sendRequest(path, opts);

  if (res.status === 401 && !path.startsWith("/api/auth/")) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      res = await sendRequest(path, opts);
    }
  }

  if (res.status === 401 && !path.startsWith("/api/auth/")) {
    onSessionExpired?.();
  }

  const json = (await res.json().catch(() => null)) as { data?: T; meta?: PageMeta; error?: ApiErrorBody } | null;
  if (!res.ok || !json || json.error) {
    const e = json?.error;
    throw new ApiError(res.status, e?.code ?? "UNKNOWN", e?.message ?? "Something went wrong. Please try again.", e?.details);
  }
  return { data: json.data as T, meta: json.meta };
}

/** A friendly message for any thrown value. */
export const errorMessage = (err: unknown) => (err instanceof Error ? err.message : "Something went wrong. Please try again.");

// ───────────────────────── Wire types ─────────────────────────

import type { CatalogBrand, Product, ProductOffer } from "@/types";

/** GET /api/catalog/products */
export type ApiProductPage = {
  products: Product[];
  total: number;
  page: number;
  size: number;
  brands: { brand: CatalogBrand; count: number }[];
};
// What the JSON actually contains: ids are strings (BigInt can't go in JSON),
// money is a 2-decimal string ("64990.00"), dates are ISO strings.

type ApiErrorBody = { code: string; message: string; details?: unknown };
export type PageMeta = { page: number; limit: number; total: number; totalPages: number };
export type Money = string;

export type ApiRole = "SUPER_ADMIN" | "ORG_ADMIN" | "EMPLOYEE";

export type ApiUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string | null;
  phone: string | null;
  role: ApiRole;
  gender: "MALE" | "FEMALE" | "OTHER" | "PREFER_NOT_TO_SAY" | null;
  dob: string | null;
  profilePic: string | null;
  organization: { id: string; name: string; logoUrl: string | null } | null;
};

export type ApiOtpRequest = { email: string; isNewUser: boolean; expiresInSeconds: number; devCode?: string };

export type ApiAddressType = "HOME" | "WORK" | "OTHER" | "BILLING";

export type ApiAddress = {
  id: string;
  type: ApiAddressType;
  contactName: string | null;
  contactPhone: string | null;
  line1: string;
  line2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  country: string;
  pincode: string;
  isDefault: boolean;
  createdAt: string;
};

/** Cart lines embed the catalogue product (null if it has left the catalogue). */
export type ApiCartProduct = Product;

export type ApiCartIssue = "UNAVAILABLE" | "OUT_OF_STOCK" | "INSUFFICIENT_STOCK" | "LIMIT_EXCEEDED";

export type ApiCart = {
  items: {
    productId: string;
    quantity: number;
    product: ApiCartProduct | null;
    offer: (Omit<ProductOffer, "listPrice"> & { listPrice: Money }) | null;
    unitPrice: Money;
    lineTotal: Money;
    mrpTotal: Money;
    available: boolean;
    issue: ApiCartIssue | null;
  }[];
  summary: {
    itemCount: number;
    mrpTotal: Money;
    subTotal: Money;
    taxAmount: Money;
    shippingCharge: Money;
    totalAmount: Money;
    savings: Money;
    /** Cashback this cart would earn after delivery, before any wallet money is used. */
    cashback: Money;
    freeDeliveryFrom: Money;
  };
  canCheckout: boolean;
  /** Only when a coupon was sent (POST /api/coupons/preview). */
  coupon?: { name: string; percent: Money; max: Money | null; used: boolean } | null;
};

export type ApiOrderStatus = "PENDING" | "CONFIRMED" | "PROCESSING" | "SHIPPED" | "DELIVERED" | "CANCELLED" | "RETURNED";
export type ApiPaymentStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED";
export type ApiPaymentMethod = "COD" | "UPI" | "CARD";

export type ApiReimbursementStatus = "REQUESTED" | "APPROVED" | "REJECTED" | "PAID" | "CANCELLED" | "RECOVERY_DUE";

export type ApiChallenge = {
  id: string;
  productId: string;
  productName: string;
  imageUrl: string | null;
  quantity: number;
  ourUnitPrice: Money;
  competitorUrl: string;
  status: "SUBMITTED" | "APPROVED" | "REJECTED" | "WITHDRAWN";
  approvedPrice: Money | null;
  offerValidUntil: string | null;
  rejectReason: string | null;
  slaDueAt: string;
  respondedAt: string | null;
  createdAt: string;
  expired: boolean;
};

export type ApiWallet = {
  balance: Money;
  entries: { id: string; type: "EARNED" | "REDEEMED" | "RESTORED" | "REVERSED"; amount: Money; createdAt: string; order: { orderNumber: string } }[];
};

/** A snapshot taken when the order was placed (the catalogue may have changed since). */
export type ApiOrderItem = {
  productId: string;
  productName: string;
  sku: string | null;
  imageUrl: string | null;
  quantity: number;
  unitPrice: Money;
  unitMrp: Money | null;
  /** Member price before any offer (null on orders from before offers existed). */
  listPrice?: Money | null;
  catalog?: { id: string; name: string; orgId: string | null } | null;
  coupon?: { id: string; name: string; code: string; orgId: string | null } | null;
  totalPrice: Money;
  taxAmount?: Money;
  cashbackAmount?: Money;
};

export type ApiOrder = {
  id: string;
  orderNumber: string;
  status: ApiOrderStatus;
  paymentStatus: ApiPaymentStatus;
  paymentMethod: ApiPaymentMethod;
  subTotal: Money;
  taxAmount: Money;
  shippingCharge: Money;
  totalAmount: Money;
  walletUsed?: Money;
  purchaseType?: "STANDARD" | "BYOD";
  refundDue?: Money | null;
  carrier?: string | null;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
  reimbursement?: { status: ApiReimbursementStatus; amount: Money; reference: string | null; note: string | null } | null;
  notes: string | null;
  placedAt: string;
  items: ApiOrderItem[];
  shippingAddress?: ApiAddress;
  user?: { email: string };
};
