import { jest } from "@jest/globals";
import type { AuthTokenRow } from "../../../src/dao/interfaces/rows/AuthTokenRow.js";
jest.unstable_mockModule("../../../src/config/serverConfig.js", () => ({
  serverConfig: { auth: { ttlKey: "ttl_at" } },
}));
const { AuthToken } = await import("../../../src/model/entity/AuthToken.js");
const now = new Date("2026-01-01T00:00:00.123Z");
const row: AuthTokenRow = {
  token_id: "id",
  token: "hash",
  type: "short",
  user_id: "user",
  created_at: now.toISOString(),
  last_used_at: now.toISOString(),
  expires_at: now.toISOString(),
  revoked_at: null,
  ttl_at: 1767225600,
};
const makeToken = (id = "id", hash = "hash") =>
  new AuthToken(id, hash, "short", "user", now, now, now, null, 1767225600123);

describe("AuthToken", () => {
  it("preserves all constructor values", () => {
    expect(makeToken()).toMatchObject({
      tokenId: "id",
      hashedToken: "hash",
      type: "short",
      userId: "user",
      createdAt: now,
      lastUsedAt: now,
      expiresAt: now,
      revokedAt: null,
      ttlAt: 1767225600123,
    });
  });

  it("serializes dates and floors millisecond TTL to epoch seconds", () => {
    expect(makeToken().convertToAuthTokenRow()).toEqual(row);
  });

  it("serializes updated expiration, last usage, revocation and TTL", () => {
    const token = makeToken();
    const later = new Date("2026-01-02T00:00:00.000Z");
    token.lastUsedAt = later;
    token.expiresAt = later;
    token.revokedAt = later;
    token.ttlAt = 1234;
    expect(token.convertToAuthTokenRow()).toEqual({
      ...row,
      last_used_at: later.toISOString(),
      expires_at: later.toISOString(),
      revoked_at: later.toISOString(),
      ttl_at: 1,
    });
  });

  it.each([null, now.toISOString()])(
    "parses nullable revocation %j and restores TTL milliseconds",
    (revoked_at) => {
      expect(AuthToken.toAuthToken({ ...row, type: "long", revoked_at })).toMatchObject({
        tokenId: "id",
        hashedToken: "hash",
        type: "long",
        userId: "user",
        createdAt: now,
        lastUsedAt: now,
        expiresAt: now,
        revokedAt: revoked_at ? now : null,
        ttlAt: row.ttl_at * 1000,
      });
    },
  );

  it.each([
    ["", "hash"],
    ["id", ""],
    ["", ""],
  ])("rejects missing token credentials when serializing (%j, %j)", (id, hash) => {
    expect(() => makeToken(id, hash).convertToAuthTokenRow()).toThrow(
      "Auth tokenId or token malformed",
    );
  });

  it.each([{ token_id: "" }, { token: "" }])("rejects missing stored credentials %j", (invalid) => {
    expect(() => AuthToken.toAuthToken({ ...row, ...invalid })).toThrow(
      "Auth tokenId or token malformed",
    );
  });
});
