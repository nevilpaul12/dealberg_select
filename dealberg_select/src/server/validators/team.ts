import { z } from "zod";

import { idField } from "./common";

/** "  Tech   team " → "Tech team" */
const teamName = z
  .string()
  .transform((v) => v.trim().replace(/\s+/g, " "))
  .pipe(z.string().min(1, "Team name is required").max(100));

export const createTeamSchema = z.object({
  name: teamName,
  orgId: idField.optional(), // SUPER_ADMIN must send it; an ORG_ADMIN's own org is forced server-side
});

export const updateTeamSchema = z.object({ name: teamName });

export const addTeamMembersSchema = z.object({ userIds: z.array(idField).min(1, "Choose at least one person").max(200) });

export const listTeamsQuery = z.object({
  orgId: z.string().regex(/^\d+$/).transform(BigInt).optional(), // SUPER_ADMIN only
});
