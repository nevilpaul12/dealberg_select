import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => {
  const mock = {
    team: { findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    teamMember: { createMany: vi.fn(), deleteMany: vi.fn() },
    catalogAudience: { deleteMany: vi.fn() },
    user: { count: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
    organization: { findUnique: vi.fn() },
    $transaction: vi.fn(),
  };
  return mock;
});
vi.mock("@/server/db", () => ({ prisma: db }));

import type { AuthUser } from "@/server/auth/guards";

import { addTeamMembers, createTeam, getTeam, listTeams, removeTeamMember, renameTeam } from "./team";
import { updateUserByAdmin } from "./user";

const ORG = BigInt(18);
const OTHER_ORG = BigInt(99);
const admin = { id: BigInt(1), role: "ORG_ADMIN", organization: { id: ORG } } as AuthUser;
const staff = { id: BigInt(2), role: "SUPER_ADMIN", organization: null } as AuthUser;
const team = { id: BigInt(5), orgId: ORG, name: "Tech", createdAt: new Date(), _count: { members: 0 } };

beforeEach(() => {
  vi.resetAllMocks();
  db.team.findFirst.mockResolvedValue(team);
  db.team.findMany.mockResolvedValue([]);
  db.team.create.mockResolvedValue(team);
  db.team.update.mockResolvedValue(team);
  db.$transaction.mockImplementation((fn: (tx: typeof db) => unknown) => fn(db));
});

describe("scope", () => {
  it("pins an org admin to their own org even if they ask for another", async () => {
    await listTeams(admin, { orgId: OTHER_ORG });
    expect(db.team.findMany.mock.calls[0][0].where).toEqual({ orgId: ORG });
  });

  it("answers 404 for another org's team", async () => {
    db.team.findFirst.mockResolvedValue(null);
    await expect(getTeam(admin, BigInt(7))).rejects.toMatchObject({ status: 404 });
    expect(db.team.findFirst.mock.calls[0][0].where).toEqual({ id: BigInt(7), orgId: ORG });
  });

  it("lets DealBerg staff see every org", async () => {
    await listTeams(staff);
    expect(db.team.findMany.mock.calls[0][0].where).toEqual({});
  });
});

describe("create and rename", () => {
  it("forces an org admin's own org", async () => {
    await expect(createTeam(admin, { name: "Ops", orgId: OTHER_ORG })).rejects.toMatchObject({ status: 403 });
    await createTeam(admin, { name: "Ops" });
    expect(db.team.create.mock.calls[0][0].data).toEqual({ orgId: ORG, name: "Ops" });
  });

  it("makes DealBerg staff say which org", async () => {
    await expect(createTeam(staff, { name: "Ops" })).rejects.toMatchObject({ status: 400 });
  });

  it("refuses a name that differs only by case", async () => {
    db.team.findMany.mockResolvedValue([{ id: BigInt(6), name: "Finance" }]);
    await expect(createTeam(admin, { name: "FINANCE" })).rejects.toMatchObject({ status: 409 });
  });

  it("lets a team change the case of its own name", async () => {
    db.team.findMany.mockResolvedValue([{ id: team.id, name: "Tech" }]);
    await expect(renameTeam(admin, team.id, { name: "TECH" })).resolves.toBeDefined();
  });
});

describe("members", () => {
  it("adds nobody if one person isn't an active member of the team's org", async () => {
    db.user.count.mockResolvedValue(1); // two asked for, one valid
    await expect(addTeamMembers(admin, team.id, { userIds: [BigInt(10), BigInt(11)] })).rejects.toMatchObject({ status: 400 });
    expect(db.user.count.mock.calls[0][0].where).toMatchObject({ orgId: ORG, isActive: true });
    expect(db.teamMember.createMany).not.toHaveBeenCalled();
  });

  it("counts a repeated id once", async () => {
    db.user.count.mockResolvedValue(1);
    db.teamMember.createMany.mockResolvedValue({ count: 1 });
    expect(await addTeamMembers(admin, team.id, { userIds: [BigInt(10), BigInt(10)] })).toMatchObject({ added: 1 });
  });

  it("answers 404 when removing someone who isn't in the team", async () => {
    db.teamMember.deleteMany.mockResolvedValue({ count: 0 });
    await expect(removeTeamMember(admin, team.id, BigInt(10))).rejects.toMatchObject({ status: 404 });
  });
});

describe("moving to another organization", () => {
  const person = { id: BigInt(10), role: "EMPLOYEE", email: "x@new.com", organization: { id: ORG } };
  beforeEach(() => {
    db.user.findFirst.mockResolvedValue(person);
    db.organization.findUnique.mockResolvedValue({ domains: [{ domain: "new.com" }] });
  });

  it("takes the person out of their old teams and catalogs", async () => {
    await updateUserByAdmin(staff, person.id, { orgId: OTHER_ORG });
    expect(db.teamMember.deleteMany).toHaveBeenCalledWith({ where: { userId: person.id } });
    expect(db.catalogAudience.deleteMany).toHaveBeenCalledWith({ where: { userId: person.id } });
  });

  it("keeps their teams on any other edit", async () => {
    await updateUserByAdmin(admin, person.id, { firstName: "New" });
    expect(db.teamMember.deleteMany).not.toHaveBeenCalled();
  });
});
