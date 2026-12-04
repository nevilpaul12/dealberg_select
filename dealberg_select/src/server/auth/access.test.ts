// Who is let in: at sign-in (resolveLoginTarget) and on every request after it (loadActiveUserById).
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ user: { findUnique: vi.fn() }, orgDomain: { findUnique: vi.fn() } }));
vi.mock("@/server/db", () => ({ prisma: db }));

import { loadActiveUserById } from "./guards";
import { resolveLoginTarget } from "./login";

const org = (status: "ACTIVE" | "INACTIVE") => ({ id: BigInt(18), name: "Tygo Franchise", logoUrl: null, status });
const user = (over: object = {}) => ({ id: BigInt(5), role: "EMPLOYEE", isActive: true, organization: org("ACTIVE"), ...over });

beforeEach(() => vi.resetAllMocks());

describe("every request", () => {
  it("lets an active user of an active company in", async () => {
    db.user.findUnique.mockResolvedValue(user());
    expect(await loadActiveUserById("5")).toMatchObject({ id: BigInt(5) });
  });

  it("stops a deactivated user", async () => {
    db.user.findUnique.mockResolvedValue(user({ isActive: false }));
    expect(await loadActiveUserById("5")).toBeNull();
  });

  it("stops everyone in an inactive company", async () => {
    db.user.findUnique.mockResolvedValue(user({ organization: org("INACTIVE") }));
    expect(await loadActiveUserById("5")).toBeNull();
  });

  it("lets DealBerg staff in without a company", async () => {
    db.user.findUnique.mockResolvedValue(user({ role: "SUPER_ADMIN", organization: null }));
    expect(await loadActiveUserById("5")).not.toBeNull();
  });
});

describe("sign-in", () => {
  it("puts a new person in the company that owns their email domain", async () => {
    db.user.findUnique.mockResolvedValue(null);
    db.orgDomain.findUnique.mockResolvedValue({ organization: org("ACTIVE") });
    expect(await resolveLoginTarget("new@tygo.com")).toEqual({ kind: "new", orgId: BigInt(18) });
    expect(db.orgDomain.findUnique.mock.calls[0][0].where).toEqual({ domain: "tygo.com" });
  });

  it("turns away an unknown domain", async () => {
    db.user.findUnique.mockResolvedValue(null);
    db.orgDomain.findUnique.mockResolvedValue(null);
    await expect(resolveLoginTarget("someone@gmail.com")).rejects.toMatchObject({ status: 403, code: "NOT_A_MEMBER" });
  });

  it("turns away a deactivated user", async () => {
    db.user.findUnique.mockResolvedValue(user({ isActive: false }));
    await expect(resolveLoginTarget("x@tygo.com")).rejects.toMatchObject({ status: 403, code: "ACCOUNT_DISABLED" });
  });

  it("turns away people of an inactive company", async () => {
    db.user.findUnique.mockResolvedValue(user({ organization: org("INACTIVE") }));
    await expect(resolveLoginTarget("x@tygo.com")).rejects.toMatchObject({ status: 403, code: "ORG_INACTIVE" });
  });
});
