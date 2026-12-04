// HTTP plumbing shared by every Route Handler.
//
// Every response uses one envelope so the frontend can handle them uniformly:
//   success → { "data": ..., "meta"?: { page, limit, total, totalPages } }
//   failure → { "error": { "code": "NOT_FOUND", "message": "...", "details"?: ... } }
//
// Handlers just `throw` (an AppError, a ZodError, a Prisma error...) and the
// route() wrapper turns it into the right status code. No try/catch in handlers.
import "server-only";

import { AsyncLocalStorage } from "node:async_hooks";

import type { NextRequest } from "next/server";
import { ZodError, type z } from "zod";

import { Prisma } from "@/generated/prisma/client";

// ───────────────────────── Errors ─────────────────────────

export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

export const badRequest = (message: string, details?: unknown) => new AppError(400, "BAD_REQUEST", message, details);
export const unauthorized = (message = "Please sign in") => new AppError(401, "UNAUTHORIZED", message);
export const forbidden = (message = "You don't have permission to do this") => new AppError(403, "FORBIDDEN", message);
export const notFound = (what = "Resource") => new AppError(404, "NOT_FOUND", `${what} not found`);
export const conflict = (message: string, details?: unknown) => new AppError(409, "CONFLICT", message, details);
export const tooManyRequests = (message: string, details?: unknown) => new AppError(429, "TOO_MANY_REQUESTS", message, details);

// ───────────────────────── Responses ─────────────────────────

/**
 * How values become JSON:
 *   - BigInt ids → strings (JSON.stringify can't handle BigInt): 42n → "42"
 *   - Decimals → fixed 2-place strings: "64990.00", "15.96". Every Decimal column in this schema
 *     is money or a tax rate with 2 decimals. Strings keep money exact (no JS float rounding).
 * JSON.stringify calls a Decimal's own toJSON() before the replacer sees it, so the replacer
 * reads the ORIGINAL value from `this[key]` (the object being serialised).
 */
function toJson(body: unknown) {
  return JSON.stringify(body, function (this: Record<string, unknown>, key, value) {
    const original = this[key];
    if (Prisma.Decimal.isDecimal(original)) return original.toFixed(2);
    return typeof value === "bigint" ? value.toString() : value;
  });
}

function json(body: unknown, status: number) {
  return new Response(toJson(body), { status, headers: { "Content-Type": "application/json" } });
}

export type PageMeta = { page: number; limit: number; total: number; totalPages: number };

export const ok = (data: unknown, meta?: PageMeta) => json(meta ? { data, meta } : { data }, 200);
export const created = (data: unknown) => json({ data }, 201);

const fail = (status: number, code: string, message: string, details?: unknown) =>
  json({ error: { code, message, ...(details !== undefined && { details }) } }, status);

// ───────────────────────── Error mapping ─────────────────────────

/** Turns anything a handler throws into an HTTP error response. */
function toErrorResponse(err: unknown): Response {
  if (err instanceof AppError) return fail(err.status, err.code, err.message, err.details);

  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({ field: i.path.join(".") || undefined, message: i.message }));
    return fail(400, "VALIDATION_ERROR", "Some fields are invalid", details);
  }

  // Known database errors — codes listed at https://www.prisma.io/docs/orm/reference/error-reference
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case "P2002": { // unique constraint
        const details = uniqueFields(err);
        const field = details?.fields.length === 1 ? details.fields[0] : "value";
        return fail(409, "CONFLICT", `This ${field} is already in use`, details);
      }
      case "P2025": // record to update/delete not found
        return fail(404, "NOT_FOUND", "Resource not found");
      case "P2003": // foreign key constraint
        return fail(409, "CONFLICT", "This record is linked to other records");
      case "P2000": // value too long for column
        return fail(400, "VALIDATION_ERROR", "A value is too long");
    }
  }

  // Anything else is a bug: log it for us, but don't leak internals to the client.
  console.error(err);
  return fail(500, "INTERNAL_ERROR", "Something went wrong");
}

/**
 * Which field caused a unique violation. With the pg driver adapter Prisma reports the
 * index name, e.g. "users_phone_key" (Postgres names them <table>_<column>_key), so we
 * recover the column from it: "users_phone_key" → "phone", "orders_order_number_key" → "orderNumber".
 */
function uniqueFields(err: Prisma.PrismaClientKnownRequestError) {
  type Meta = {
    target?: string[] | string;
    modelName?: string;
    driverAdapterError?: { cause?: { table?: string; constraint?: { fields?: string[]; index?: string } } };
  };
  const meta = err.meta as Meta | undefined;
  const cause = meta?.driverAdapterError?.cause;
  let fields = meta?.target ?? cause?.constraint?.fields;
  const index = cause?.constraint?.index;
  if (!fields && index && cause?.table && index.startsWith(`${cause.table}_`) && index.endsWith("_key")) {
    const column = index.slice(cause.table.length + 1, -"_key".length);
    fields = [column.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())];
  }
  return fields ? { fields: ([] as string[]).concat(fields) } : undefined;
}

// ───────────────────────── Wrapper ─────────────────────────

/** The request being handled, so guards can check the method without every handler passing it. */
const currentRequest = new AsyncLocalStorage<{ method: string; pathname: string }>();

/** Method and path of the request this code is running for (undefined outside a route handler). */
export const requestInfo = () => currentRequest.getStore();

/**
 * Wrap every exported handler:  export const GET = route(async (req, ctx) => ok(...))
 * Catches anything thrown inside and converts it with toErrorResponse().
 */
export function route<Ctx = unknown>(handler: (req: NextRequest, ctx: Ctx) => Promise<Response>) {
  return async (req: NextRequest, ctx: Ctx): Promise<Response> =>
    currentRequest.run({ method: req.method, pathname: req.nextUrl.pathname }, async () => {
      try {
        return await handler(req, ctx);
      } catch (err) {
        return toErrorResponse(err);
      }
    });
}

// ───────────────────────── Input parsing ─────────────────────────

/** Read and validate a JSON body. Throws 400 for malformed JSON or invalid fields. */
export async function parseBody<S extends z.ZodType>(req: NextRequest, schema: S): Promise<z.output<S>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw badRequest("Request body must be valid JSON");
  }
  return schema.parse(raw);
}

/** Validate ?query=params. Repeated keys are not supported (last one wins). */
export function parseQuery<S extends z.ZodType>(req: NextRequest, schema: S): z.output<S> {
  return schema.parse(Object.fromEntries(req.nextUrl.searchParams));
}

/** Dynamic segment "[id]" → BigInt. Non-numeric ids can't exist, so they're a 404. */
export function parseId(raw: string, what = "Resource"): bigint {
  if (!/^\d{1,19}$/.test(raw)) throw notFound(what);
  return BigInt(raw);
}

/** { page, limit } → Prisma's { skip, take } plus a function that builds the response meta. */
export function paginate({ page, limit }: { page: number; limit: number }) {
  return {
    skip: (page - 1) * limit,
    take: limit,
    meta: (total: number): PageMeta => ({ page, limit, total, totalPages: Math.ceil(total / limit) }),
  };
}
