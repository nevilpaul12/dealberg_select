// Reusable field rules shared by every resource's validators.
import { z } from "zod";

export const emailField = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address")).pipe(z.string().max(150));

/**
 * Indian mobile number. Accepts "9876543210", "+91 98765 43210", "+91-98765-43210"
 * and normalises all of them to "+919876543210" so the unique index on users.phone
 * treats them as the same number.
 */
export const phoneField = z
  .string({
    error: (iss) => (iss.input === undefined ? "Phone number is required" : iss.input === null ? "Phone number can't be removed" : "Phone number must be text"),
  })
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ""))
  .refine((v) => /^(\+91)?[6-9]\d{9}$/.test(v), "Enter a valid 10-digit Indian mobile number")
  .transform((v) => (v.startsWith("+91") ? v : `+91${v}`));

/** IDs travel as strings in JSON (BigInt can't), so accept "42" or 42 and convert to BigInt. */
export const idField = z.union([z.string().regex(/^\d+$/, "Invalid id"), z.number().int().positive()]).transform((v) => BigInt(v));

/** "1995-08-21" → Date (for @db.Date columns like dob and joining_date). */
export const dateOnlyField = z.iso.date().transform((v) => new Date(`${v}T00:00:00.000Z`));

/** File location (image, logo, document): an absolute URL ("https://...") or a path in /public ("/brands/apple.svg"). */
export const urlOrPathField = z
  .string()
  .trim()
  .max(255)
  .refine((v) => v.startsWith("/") || URL.canParse(v), "Must be a URL or a path starting with /");

/** Query-string booleans: "true"/"1"/"yes" → true, "false"/"0"/"no" → false. */
export const queryBool = z.stringbool().default(false);

/** ?page=2&limit=20 — query values arrive as strings, so z.coerce turns "2" into 2. */
export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

/** For PATCH bodies: reject {} so "nothing to update" is a clear 400, not a silent no-op. */
export const atLeastOneField = <T extends Record<string, unknown>>(v: T) => Object.values(v).some((x) => x !== undefined);
export const NOTHING_TO_UPDATE = { message: "Send at least one field to update" };
