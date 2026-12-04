import { SignJWT } from "jose";
import { describe, expect, it } from "vitest";

import { signAccessToken, signRefreshToken, verifyAccessToken, verifyRefreshToken } from "./jwt";

const payload = { sub: "42", role: "EMPLOYEE" };

describe("login tokens", () => {
  it("accepts a token it signed", async () => {
    expect(await verifyAccessToken(await signAccessToken(payload))).toMatchObject({ sub: "42", role: "EMPLOYEE" });
  });

  it("rejects a plain email, which is what the old dummy cookie held", async () => {
    expect(await verifyAccessToken("admin@dealberg.com")).toBeNull();
  });

  it("rejects a token with edited contents", async () => {
    const [head, , signature] = (await signAccessToken(payload)).split(".");
    const forged = Buffer.from(JSON.stringify({ sub: "1", role: "SUPER_ADMIN", type: "access", exp: 9999999999 })).toString("base64url");
    expect(await verifyAccessToken(`${head}.${forged}.${signature}`)).toBeNull();
  });

  it("rejects a token signed with another secret", async () => {
    const token = await new SignJWT({ role: "SUPER_ADMIN", type: "access" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("1")
      .setExpirationTime("15m")
      .sign(new TextEncoder().encode("some-other-secret-that-is-long-enough!!"));
    expect(await verifyAccessToken(token)).toBeNull();
  });

  it("rejects an expired token", async () => {
    const token = await new SignJWT({ role: "EMPLOYEE", type: "access" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("42")
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(new TextEncoder().encode(process.env.JWT_SECRET));
    expect(await verifyAccessToken(token)).toBeNull();
  });

  it("doesn't let one kind of token stand in for the other", async () => {
    expect(await verifyAccessToken(await signRefreshToken(payload))).toBeNull();
    expect(await verifyRefreshToken(await signAccessToken(payload))).toBeNull();
  });
});
