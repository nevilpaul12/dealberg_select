import { createHmac } from "node:crypto";

import { beforeEach, describe, expect, it, vi } from "vitest";

// A tiny in-memory stand-in for the otp_codes row, with the same "only if" rules as the SQL.
const row = vi.hoisted(() => ({ id: BigInt(1), codeHash: "", attempts: 0, consumedAt: null as Date | null }));
vi.mock("@/server/db", () => ({
  prisma: {
    otpCode: {
      findFirst: async () => (row.consumedAt ? null : { ...row }),
      updateMany: async ({ where, data }: { where: { attempts?: { lt: number } }; data: { attempts?: object; consumedAt?: Date } }) => {
        if (row.consumedAt) return { count: 0 };
        if (where.attempts && row.attempts >= where.attempts.lt) return { count: 0 };
        if (data.attempts) row.attempts++;
        if (data.consumedAt) row.consumedAt = data.consumedAt;
        return { count: 1 };
      },
    },
  },
}));

import { consumeCode } from "./otp";

const EMAIL = "x@tygo.com";
beforeEach(() => {
  row.codeHash = createHmac("sha256", process.env.JWT_SECRET!).update(`${EMAIL}:123456`).digest("hex");
  row.attempts = 0;
  row.consumedAt = null;
});

describe("consumeCode", () => {
  it("accepts the right code once only", async () => {
    await expect(consumeCode(EMAIL, "123456")).resolves.toBeUndefined();
    await expect(consumeCode(EMAIL, "123456")).rejects.toMatchObject({ status: 400 });
  });

  it("doesn't accept the code for a different email", async () => {
    await expect(consumeCode("other@tygo.com", "123456")).rejects.toMatchObject({ status: 400 });
  });

  it("counts down the guesses, then refuses even the right code", async () => {
    for (const attemptsLeft of [4, 3, 2, 1, 0]) {
      await expect(consumeCode(EMAIL, "000000")).rejects.toMatchObject({ status: 400, details: { attemptsLeft } });
    }
    await expect(consumeCode(EMAIL, "123456")).rejects.toMatchObject({ status: 429 });
  });

  it("allows only 5 guesses even when 50 arrive at once", async () => {
    const results = await Promise.allSettled(Array.from({ length: 50 }, () => consumeCode(EMAIL, "000000")));
    const compared = results.filter((r) => r.status === "rejected" && r.reason.status === 400);
    expect(compared).toHaveLength(5);
  });
});
