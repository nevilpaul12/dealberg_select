"use client";

import { createMemoryStore } from "@/lib/local-store";

const store = createMemoryStore({ open: false });

export const useTour = store.useValue;
export const openTour = () => store.set({ open: true });
export const closeTour = () => store.set({ open: false });

export const TOUR_SEEN_KEY = "dealberg-select-tour-seen";
