// Input rules for user endpoints.
//
// Phone rule:
//   - Admin creates a user (POST /api/users)      → phone REQUIRED
//   - Employee signs up via email OTP              → no phone (we only know their email)
//   - Anyone updates a profile (PATCH)             → phone optional, but an
//     admin-created user's phone can't be removed (enforced in the PATCH handler)
// The DB column stays nullable because of the OTP path; this schema is what
// makes it mandatory for admins.
import { z } from "zod";

import { AdminAccess, Gender, UserRole } from "@/generated/prisma/enums";

import { atLeastOneField, dateOnlyField, emailField, idField, NOTHING_TO_UPDATE, paginationQuery, phoneField } from "./common";

const name = (max: number) => z.string().trim().min(1).max(max);

const profileFields = {
  firstName: name(50),
  lastName: name(50).optional(),
  gender: z.enum(Gender).optional(),
  dob: dateOnlyField.optional(),
  profilePic: z.url().max(255).optional(),
};

/** POST /api/users — used by SUPER_ADMIN / ORG_ADMIN. */
export const adminCreateUserSchema = z.object({
  ...profileFields,
  email: emailField,
  phone: phoneField, // required, not .optional()
  role: z.enum(UserRole).default(UserRole.EMPLOYEE),
  /** SUPER_ADMIN only: FULL (default) or VIEW. Ignored for other roles. */
  adminAccess: z.enum(AdminAccess).optional(),
  orgId: idField.optional(), // ORG_ADMIN's own org is forced server-side
  joiningDate: dateOnlyField.optional(),
});
export type AdminCreateUserInput = z.infer<typeof adminCreateUserSchema>;

/**
 * PATCH /api/users/[id] (admin) — every field optional.
 * Careful: in zod 4 a .default() survives .partial(), so `role` would silently become
 * EMPLOYEE on every PATCH that omits it. Re-declaring it without a default fixes that.
 */
export const adminUpdateUserSchema = adminCreateUserSchema
  .omit({ email: true })
  .partial()
  .extend({ role: z.enum(UserRole).optional(), orgId: idField.nullish(), isActive: z.boolean().optional() })
  .refine(atLeastOneField, NOTHING_TO_UPDATE);

export const listUsersQuery = paginationQuery.extend({
  q: z.string().trim().max(150).optional(), // name, email or phone
  orgId: z.string().regex(/^\d+$/).transform(BigInt).optional(),
  role: z.enum(UserRole).optional(),
  adminAccess: z.enum(AdminAccess).optional(), // DealBerg staff with this access (implies role=SUPER_ADMIN)
  isActive: z.stringbool().optional(),
  teamId: z.string().regex(/^\d+$/).transform(BigInt).optional(), // only people in this team
  notInTeamId: z.string().regex(/^\d+$/).transform(BigInt).optional(), // only people NOT in this team
});

/** PATCH /api/me — a user editing their own profile (can't change role/org/email). */
export const updateMeSchema = z.object({ ...profileFields, phone: phoneField }).partial().refine(atLeastOneField, NOTHING_TO_UPDATE);
