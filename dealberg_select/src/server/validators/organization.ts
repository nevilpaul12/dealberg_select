import { z } from "zod";

import { OrgCategory, OrgSize, OrgStatus } from "@/generated/prisma/enums";

import { addressFields } from "./address";
import { atLeastOneField, emailField, idField, NOTHING_TO_UPDATE, paginationQuery, urlOrPathField } from "./common";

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

export const createOrganizationSchema = z.object({
  ...orgFields,
  status: z.enum(OrgStatus).default(OrgStatus.PENDING),
  /** Email domains of its employees. The first one becomes the primary domain. */
  domains: z
    .array(domainField)
    .min(1, "Add at least one email domain")
    .max(20)
    .refine((d) => new Set(d).size === d.length, "Domains must be unique"),
  address: addressFields.optional(),
});

/** Status has its own endpoint (it's a workflow, not a field edit); domains have theirs too. */
export const updateOrganizationSchema = z
  .object({
    ...orgFields,
    name: orgFields.name.optional(),
    /** Must be one of this org's own domains. */
    primaryDomainId: idField.optional(),
    /** Creates the org's address, or updates it if one exists. */
    address: addressFields.optional(),
  })
  .refine(atLeastOneField, NOTHING_TO_UPDATE);

export const changeOrgStatusSchema = z.object({ status: z.enum(OrgStatus) });

export const addDomainSchema = z.object({ domain: domainField });

export const listOrganizationsQuery = paginationQuery.extend({
  q: z.string().trim().max(150).optional(),
  status: z.enum(OrgStatus).optional(),
  size: z.enum(OrgSize).optional(),
  category: z.enum(OrgCategory).optional(),
});
