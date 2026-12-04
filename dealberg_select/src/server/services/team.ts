// Teams: groups of people inside one organization. Offers (catalogs) can target a team.
//
// Who can do what:
//   SUPER_ADMIN → any org's teams.
//   ORG_ADMIN   → only their own org's teams. Other orgs' teams answer 404, so ids can't be probed.
// A team only ever contains people of its own organization.
import "server-only";

import type { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";
import type { AuthUser } from "@/server/auth/guards";
import { prisma } from "@/server/db";
import { badRequest, conflict, forbidden, notFound } from "@/server/http";
import type { addTeamMembersSchema, createTeamSchema, listTeamsQuery, updateTeamSchema } from "@/server/validators/team";

import { actorOrgId } from "./user";

const teamSelect = {
  id: true,
  orgId: true,
  name: true,
  createdAt: true,
  _count: { select: { members: true } },
} satisfies Prisma.TeamSelect;

type TeamRow = Prisma.TeamGetPayload<{ select: typeof teamSelect }>;

const toDto = ({ _count, ...team }: TeamRow) => ({ ...team, memberCount: _count.members });

const teamScope = (actor: AuthUser): Prisma.TeamWhereInput => (actor.role === "SUPER_ADMIN" ? {} : { orgId: actorOrgId(actor) });

export async function listTeams(actor: AuthUser, query: z.output<typeof listTeamsQuery> = {}) {
  const teams = await prisma.team.findMany({
    where: { ...(query.orgId && { orgId: query.orgId }), ...teamScope(actor) }, // scope LAST, so ?orgId= can't widen it
    select: teamSelect,
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
  return teams.map(toDto);
}

export async function getTeam(actor: AuthUser, id: bigint) {
  const team = await prisma.team.findFirst({ where: { id, ...teamScope(actor) }, select: teamSelect });
  if (!team) throw notFound("Team");
  return toDto(team);
}

/** "Tech" and "tech" would be confusing side by side, so names are compared ignoring case. */
async function assertNameFree(orgId: bigint, name: string, exceptId?: bigint) {
  const teams = await prisma.team.findMany({ where: { orgId }, select: { id: true, name: true } });
  if (teams.some((t) => t.id !== exceptId && t.name.toLowerCase() === name.toLowerCase())) {
    throw conflict("A team with this name already exists", { fields: ["name"] });
  }
}

export async function createTeam(actor: AuthUser, input: z.output<typeof createTeamSchema>) {
  let orgId: bigint;
  if (actor.role === "SUPER_ADMIN") {
    if (!input.orgId) throw badRequest("orgId is required", [{ field: "orgId", message: "Required" }]);
    const org = await prisma.organization.findUnique({ where: { id: input.orgId }, select: { id: true } });
    if (!org) throw badRequest("Organization does not exist");
    orgId = org.id;
  } else {
    orgId = actorOrgId(actor);
    if (input.orgId !== undefined && input.orgId !== orgId) throw forbidden("You can only create teams in your own organization");
  }
  await assertNameFree(orgId, input.name);
  return toDto(await prisma.team.create({ data: { orgId, name: input.name }, select: teamSelect }));
}

export async function renameTeam(actor: AuthUser, id: bigint, input: z.output<typeof updateTeamSchema>) {
  const team = await getTeam(actor, id);
  await assertNameFree(team.orgId, input.name, team.id);
  return toDto(await prisma.team.update({ where: { id }, data: { name: input.name }, select: teamSelect }));
}

/** Memberships go with the team (ON DELETE CASCADE). The people themselves are untouched. */
export async function deleteTeam(actor: AuthUser, id: bigint) {
  await getTeam(actor, id);
  await prisma.team.delete({ where: { id } });
  return { deleted: true };
}

/**
 * Add several people at once. All or nothing: one person who isn't an active member of the
 * team's organization rejects the request. People already in the team are skipped.
 */
export async function addTeamMembers(actor: AuthUser, id: bigint, input: z.output<typeof addTeamMembersSchema>) {
  const team = await getTeam(actor, id);
  const userIds = [...new Set(input.userIds)];
  const valid = await prisma.user.count({ where: { id: { in: userIds }, orgId: team.orgId, isActive: true } });
  if (valid !== userIds.length) {
    throw badRequest("Only active people from this team's organization can be added", [{ field: "userIds", message: "Not in this organization, or deactivated" }]);
  }
  const { count } = await prisma.teamMember.createMany({ data: userIds.map((userId) => ({ teamId: id, userId })), skipDuplicates: true });
  return { added: count, team: await getTeam(actor, id) };
}

export async function removeTeamMember(actor: AuthUser, id: bigint, userId: bigint) {
  await getTeam(actor, id);
  const { count } = await prisma.teamMember.deleteMany({ where: { teamId: id, userId } });
  if (!count) throw notFound("Team member");
  return getTeam(actor, id);
}
