import { z } from "zod";

import { idField } from "./common";

export const quantity = z.number().int("Quantity must be a whole number").min(1).max(99, "You can add at most 99 of an item");

/** productId = the product's id in the DealBerg products API. */
export const addToCartSchema = z.object({ productId: idField, quantity: quantity.default(1) });

export const setCartQuantitySchema = z.object({ quantity });
