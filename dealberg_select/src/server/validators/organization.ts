import { z } from "zod";

import { OrgCategory, OrgSize, OrgStatus } from "@/generated/prisma/enums";

import { addressFields } from "./address";
import { atLeastOneField, emailField, idField, NOTHING_TO_UPDATE, paginationQuery, urlOrPathField } from "./common";
import { byodField, cashbackField, limitField } from "./offer-catalog";

/** "@IBM.com " → "ibm.com". Must look like a hostname with at least one dot. */
export const domainField = z
  .string()
  .trim()
  .toLowerCase()
  .transform((v) => v.replace(/^@/, ""))
  .refine((v) => /^(?!-)[a-z0-9-]{1,63}(\.[a-z0-9-]{1,63})+$/.test(v) && v.length <= 255, "Enter a domain like company.com");

/** GSTIN: 2-digit state code + PAN (10) + entity number + "Z" + checksum, e.g. 29ABCDE1234F1Z5 */
const gstinField = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, "Enter a valid 15-character GSTIN");

const orgFields = {
  name: z.string().trim().min(1).max(150),
  size: z.enum(OrgSize).nullish(),
  category: z.enum(OrgCategory).nullish(),
  gstin: gstinField.nullish(),
  gstinDocument: urlOrPathField.nullish(),
  email: emailField.nullish(),
  logoUrl: urlOrPathField.nullish(),
};

/**
 * POST /api/organizations (SUPER_ADMIN).
 *
 * There is no `status` field: every new organization is created ACTIVE (any status sent is ignored).
 * `email` is required. It is the org's contact email AND the person who becomes its first ORG_ADMIN,
 * so it must be on one of the domains being created, or that person could never sign in.
 */
export const createOrganizationSchema = z
  .object({
    ...orgFields,
    email: z.string({ error: "Enter the admin's email" }).pipe(emailField),
    /** Email domains of its employees. The first one becomes the primary domain. */
    domains: z
      .array(domainField)
      .min(1, "Add at least one email domain")
      .max(20)
      .refine((d) => new Set(d).size === d.length, "Domains must be unique"),
    address: addressFields.optional(),
  })
  .refine((o) => o.domains.includes(o.email.split("@")[1] ?? ""), {
    path: ["email"],
    message: "The admin's email must be on one of the organisation's domains",
  });

/** Status has its own endpoint (it's a workflow, not a field edit); domains have theirs too. */
export const updateOrganizationSchema = z
  .object({
    ...orgFields,
    name: orgFields.name.optional(),
    /** Must be one of this org's own domains. */
    primaryDomainId: idField.optional(),
    purchaseLimit: limitField.optional(),
    cashback: cashbackField.optional(),
    byod: byodField.optional(),
    /** Creates the org's address, or updates it if one exists. */
    address: addressFields.optional(),
  })
  .refine(atLeastOneField, NOTHING_TO_UPDATE);

/**
 * PATCH /api/organizations/:id by the org's OWN ORG_ADMIN: only the profile fields.
 *
 * Not editable here, because DealBerg verifies them when it approves an org:
 *   - gstin / gstinDocument: the tax identity used for invoicing
 *   - domains / primaryDomainId: they decide who can join (adding "gmail.com" would let anyone in)
 *   - status: the approval workflow itself
 * .strict() makes a request that includes any of those fail loudly with a 400,
 * instead of silently ignoring the field and pretending the save worked.
 */
export const orgAdminUpdateOrganizationSchema = z
  .object({
    name: orgFields.name.optional(),
    size: orgFields.size,
    category: orgFields.category,
    email: orgFields.email,
    logoUrl: orgFields.logoUrl,
    address: addressFields.optional(),
    /** Most units one person may buy through the org's own catalogs per period; null = no limit. */
    purchaseLimit: limitField.optional(),
    cashback: cashbackField.optional(),
    byod: byodField.optional(),
  })
  .strict()
  .refine(atLeastOneField, NOTHING_TO_UPDATE);

export const changeOrgStatusSchema = z.object({ status: z.enum(OrgStatus) });

export const addDomainSchema = z.object({ domain: domainField });

export const listOrganizationsQuery = paginationQuery.extend({
  q: z.string().trim().max(150).optional(),
  status: z.enum(OrgStatus).optional(),
  size: z.enum(OrgSize).optional(),
  category: z.enum(OrgCategory).optional(),
});
