// Business rules for a user's saved addresses.
//
// Two invariants:
//   1. A user with addresses has exactly ONE default.
//   2. An address an order shipped to never changes. orders.shipping_address_id points at the row,
//      so editing it in place would rewrite past orders. Instead we "copy on write":
//      the old row is detached from the user (user_id = NULL, kept for the order) and
//      a new row with the changes takes its place in the address book.
import "server-only";

import type { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import { badRequest, notFound } from "@/server/http";
import type { createAddressSchema, updateAddressSchema } from "@/server/validators/address";

type Tx = Prisma.TransactionClient;

const POSTAL_FIELDS = ["type", "contactName", "contactPhone", "line1", "line2", "landmark", "city", "state", "country", "pincode"] as const;

export const listAddresses = (userId: bigint) =>
  prisma.address.findMany({ where: { userId }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] });

/** 404 for addresses that don't exist AND for other people's addresses. */
async function findOwn(userId: bigint, id: bigint) {
  const address = await prisma.address.findFirst({ where: { id, userId } });
  if (!address) throw notFound("Address");
  return address;
}

const clearDefault = (tx: Tx, userId: bigint) => tx.address.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });

const usedByOrders = async (tx: Tx, id: bigint) => (await tx.order.count({ where: { shippingAddressId: id } })) > 0;

/** After removing the default, promote the most recently added remaining address. */
async function promoteNewest(tx: Tx, userId: bigint) {
  const next = await tx.address.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } });
  if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
}

export async function createAddress(userId: bigint, input: z.output<typeof createAddressSchema>) {
  return prisma.$transaction(async (tx) => {
    const isFirst = (await tx.address.count({ where: { userId } })) === 0;
    const isDefault = input.isDefault || isFirst; // your first address is always the default
    if (isDefault) await clearDefault(tx, userId);
    return tx.address.create({ data: { ...input, userId, isDefault } });
  });
}

export async function updateAddress(userId: bigint, id: bigint, input: z.output<typeof updateAddressSchema>) {
  const current = await findOwn(userId, id);
  const { isDefault, ...postal } = input;
  if (isDefault === false && current.isDefault) throw badRequest("Make another address the default instead");

  return prisma.$transaction(async (tx) => {
    if (isDefault) await clearDefault(tx, userId);
    const keepDefault = isDefault ?? current.isDefault;
    const postalChanged = POSTAL_FIELDS.some((f) => postal[f] !== undefined && postal[f] !== current[f]);

    if (postalChanged && (await usedByOrders(tx, id))) {
      // Copy on write: freeze the old row for its orders, create the edited version.
      await tx.address.update({ where: { id }, data: { userId: null, isDefault: false } });
      const merged = Object.fromEntries(POSTAL_FIELDS.map((f) => [f, postal[f] !== undefined ? postal[f] : current[f]])) as Pick<
        typeof current,
        (typeof POSTAL_FIELDS)[number]
      >;
      return tx.address.create({ data: { ...merged, userId, isDefault: keepDefault } });
    }
    return tx.address.update({ where: { id }, data: { ...postal, isDefault: keepDefault } });
  });
}

export async function setDefaultAddress(userId: bigint, id: bigint) {
  await findOwn(userId, id);
  return prisma.$transaction(async (tx) => {
    await clearDefault(tx, userId);
    return tx.address.update({ where: { id }, data: { isDefault: true } });
  });
}

export async function deleteAddress(userId: bigint, id: bigint) {
  const current = await findOwn(userId, id);
  await prisma.$transaction(async (tx) => {
    if (await usedByOrders(tx, id)) {
      // Past orders still need it: remove it from the address book, keep the row.
      await tx.address.update({ where: { id }, data: { userId: null, isDefault: false } });
    } else {
      await tx.address.delete({ where: { id } });
    }
    if (current.isDefault) await promoteNewest(tx, userId);
  });
}
