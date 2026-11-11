"use client";

import { createLocalStore } from "@/lib/local-store";

export type CartLine = { productId: string; qty: number };

const cart = createLocalStore<CartLine[]>("dealberg-select-cart", []);

export const useCart = cart.useValue;

export function addToCart(productId: string, qty: number) {
  cart.update((lines) => {
    const existing = lines.find((l) => l.productId === productId);
    return existing
      ? lines.map((l) => (l.productId === productId ? { ...l, qty: l.qty + qty } : l))
      : [...lines, { productId, qty }];
  });
}

export const setCartQty = (productId: string, qty: number) =>
  cart.update((lines) => lines.map((l) => (l.productId === productId ? { ...l, qty } : l)));

export const removeFromCart = (productId: string) =>
  cart.update((lines) => lines.filter((l) => l.productId !== productId));

export const clearCart = () => cart.set([]);
