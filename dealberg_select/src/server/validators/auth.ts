import { z } from "zod";

import { emailField } from "./common";

export const requestOtpSchema = z.object({ email: emailField });

export const verifyOtpSchema = z.object({
  email: emailField,
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code"),
  // Only needed the first time someone signs in (we create their account then).
  firstName: z.string().trim().min(1).max(50).optional(),
  lastName: z.string().trim().min(1).max(50).optional(),
});

export const dummyLoginSchema = z.object({
  email: emailField,
  firstName: z.string().trim().min(1).max(50).optional(),
  lastName: z.string().trim().min(1).max(50).optional(),
});
