/* Token creation, validation boundaries, renewal and revocation; no real DAO or randomness. */
import { jest } from "@jest/globals";
import { mock, instance, when } from "@typestrong/ts-mockito";
import type { AuthDao } from "../../src/dao/interfaces/AuthDao.js";
import type { DaoFactory } from "../../src/dao/interfaces/factory/DaoFactory.js";
import type { AuthToken } from "../../src/model/entity/AuthToken.js";
import { DataAccessError } from "../../src/model/errors/error-code/DataAccessError.js";
const random = jest.fn().mockReturnValue(Buffer.alloc(32, 1));
const digest = jest.fn().mockReturnValue("hashed-secret");
const update = jest.fn().mockReturnValue({ digest });
const hash = jest.fn().mockReturnValue({ update });
const tokenConstructor = jest.fn(
  function (
    tokenId,
    hashedToken,
    type,
    userId,
    createdAt,
    lastUsedAt,
    expiresAt,
    revokedAt,
    ttlAt,
  ) {
    return {
      tokenId,
      hashedToken,
      type,
      userId,
      createdAt,
      lastUsedAt,
      expiresAt,
      revokedAt,
      ttlAt,
    };
  },
);
jest.unstable_mockModule("node:crypto", () => ({ randomBytes: random, createHash: hash }));
jest.unstable_mockModule("../../src/model/entity/AuthToken.js", () => ({
  AuthToken: tokenConstructor,
}));
const { AuthService } = await import("../../src/service/AuthService.js");
const now = Date.parse("2026-06-01T00:00:00.000Z");
const day = 86400000;
const shortLifetime = 7200000;
const longLifetime = 7 * day;
const dao = {
  createAuthToken: jest.fn<AuthDao["createAuthToken"]>(),
  getShortTermAuthToken: jest.fn<AuthDao["getShortTermAuthToken"]>(),
  getLongTermAuthToken: jest.fn<AuthDao["getLongTermAuthToken"]>(),
  updateAuthToken: jest.fn<AuthDao["updateAuthToken"]>(),
  getAllActiveShortTermAuthTokens: jest.fn<AuthDao["getAllActiveShortTermAuthTokens"]>(),
  getAllActiveLongTermAuthTokens: jest.fn<AuthDao["getAllActiveLongTermAuthTokens"]>(),
  updateMultipleAuthTokens: jest.fn<AuthDao["updateMultipleAuthTokens"]>(),
};
const makeToken = (overrides: Partial<AuthToken> = {}) =>
  ({
    tokenId: "id",
    hashedToken: "hashed-secret",
    type: "short",
    userId: "user",
    createdAt: new Date(now - day),
    lastUsedAt: new Date(now - 1000),
    expiresAt: new Date(now + 1000),
    revokedAt: null,
    ttlAt: now + day,
    ...overrides,
  }) as AuthToken;
let service: InstanceType<typeof AuthService>;
beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers().setSystemTime(now);
  jest.spyOn(crypto, "randomUUID").mockReturnValue("00000000-0000-4000-8000-000000000000");
  jest.spyOn(console, "warn").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
  Object.values(dao).forEach((method) => method.mockReset());
  dao.createAuthToken.mockResolvedValue(undefined);
  dao.updateAuthToken.mockResolvedValue(undefined);
  dao.updateMultipleAuthTokens.mockResolvedValue(undefined);
  dao.getShortTermAuthToken.mockResolvedValue(makeToken());
  dao.getLongTermAuthToken.mockResolvedValue(makeToken({ type: "long" }));
  dao.getAllActiveLongTermAuthTokens.mockResolvedValue([]);
  const factory = mock<DaoFactory>();
  when(factory.getAuthDao()).thenReturn(dao);
  service = new AuthService(instance(factory));
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe("AuthService creation", () => {
  it.each([
    ["short", shortLifetime],
    ["long", longLifetime],
  ] as const)(
    "creates and persists a %s token with the correct lifetimes",
    async (type, lifetime) => {
      const result =
        type === "short"
          ? await service.createShortTermAuthToken("user")
          : await service.createLongTermAuthToken("user");
      expect(result).toEqual({
        authToken: `00000000-0000-4000-8000-000000000000.${Buffer.alloc(32, 1).toString("base64url")}`,
        type,
        userId: "user",
      });
      expect(random).toHaveBeenCalledWith(32);
      expect(hash).toHaveBeenCalledWith("sha256");
      expect(update).toHaveBeenCalledWith(Buffer.alloc(32, 1).toString("base64url"));
      expect(digest).toHaveBeenCalledWith("hex");
      expect(dao.createAuthToken).toHaveBeenCalledWith({
        tokenId: "00000000-0000-4000-8000-000000000000",
        hashedToken: "hashed-secret",
        type,
        userId: "user",
        createdAt: new Date(now),
        lastUsedAt: new Date(now),
        expiresAt: new Date(now + lifetime),
        revokedAt: null,
        ttlAt: now + lifetime + day,
      });
    },
  );

  it.each([
    [new Error("offline"), "offline"],
    ["offline", "offline"],
    [new DataAccessError("DataAccess Error from AuthDAO: offline"), "offline"],
  ])("wraps persistence error %p", async (error, message) => {
    dao.createAuthToken.mockRejectedValue(error);
    await expect(service.createShortTermAuthToken("user")).rejects.toMatchObject({
      code: "AuthService",
      message: `Failed to create short term auth token: ${message}`,
    });
  });

  it("preserves colons within the underlying DAO error message", async () => {
    dao.createAuthToken.mockRejectedValue(
      new DataAccessError("DataAccess Error from AuthDAO: network: timed out"),
    );
    await expect(service.createLongTermAuthToken("user")).rejects.toThrow(
      "Failed to create long term auth token: network: timed out",
    );
  });
});

describe("AuthService validation", () => {
  it.each([
    ["short", shortLifetime],
    ["long", longLifetime],
  ] as const)("renews a valid %s token", async (type, lifetime) => {
    expect(await service.isAuthTokenValid("id.secret", type)).toEqual({
      valid: true,
      reason: "Validation successful",
      userId: "user",
    });
    expect(
      type === "short" ? dao.getShortTermAuthToken : dao.getLongTermAuthToken,
    ).toHaveBeenCalledWith("id");
    expect(
      type === "short" ? dao.getLongTermAuthToken : dao.getShortTermAuthToken,
    ).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith("secret");
    expect(dao.updateAuthToken).toHaveBeenCalledWith(
      expect.objectContaining({
        lastUsedAt: new Date(now),
        expiresAt: new Date(now + lifetime),
        ttlAt: now + lifetime + day,
      }),
    );
  });

  it("caps renewal at the absolute 30-day maximum", async () => {
    dao.getLongTermAuthToken.mockResolvedValue(
      makeToken({ type: "long", createdAt: new Date(now - 29 * day) }),
    );
    await service.isAuthTokenValid("id.secret", "long");
    expect(dao.updateAuthToken).toHaveBeenCalledWith(
      expect.objectContaining({ expiresAt: new Date(now + day), ttlAt: now + 2 * day }),
    );
  });

  it.each([
    [null, "No matching auth token"],
    [makeToken({ hashedToken: "different" }), "Hashed tokens do not match"],
    [makeToken({ revokedAt: new Date(now - 1) }), "Auth token has been revoked"],
    [makeToken({ expiresAt: new Date(now - 1) }), "Auth token has expired"],
    [
      makeToken({ createdAt: new Date(now - 30 * day - 1) }),
      "Auth token has exceeded the maximum time to live",
    ],
  ] as const)("rejects invalid stored token %p", async (token, reason) => {
    dao.getShortTermAuthToken.mockResolvedValue(token);
    expect(await service.isAuthTokenValid("id.secret", "short")).toEqual({ valid: false, reason });
    expect(dao.updateAuthToken).not.toHaveBeenCalled();
  });

  it("rejects a token at its exact expiration instant", async () => {
    dao.getShortTermAuthToken.mockResolvedValue(makeToken({ expiresAt: new Date(now) }));
    expect(await service.isAuthTokenValid("id.secret", "short")).toMatchObject({
      valid: false,
      reason: "Auth token has expired",
    });
    expect(dao.updateAuthToken).not.toHaveBeenCalled();
  });

  it("rejects a token at its absolute maximum lifetime", async () => {
    dao.getShortTermAuthToken.mockResolvedValue(makeToken({ createdAt: new Date(now - 30 * day) }));
    expect(await service.isAuthTokenValid("id.secret", "short")).toMatchObject({ valid: false });
    expect(dao.updateAuthToken).not.toHaveBeenCalled();
  });

  it.each(["", "id", ".secret", "id.", "id.secret.extra", " .secret", "id. "])(
    "rejects malformed credential %j before DAO access",
    async (credential) => {
      await expect(service.isAuthTokenValid(credential, "short")).rejects.toMatchObject({
        code: "AuthService",
      });
      expect(dao.getShortTermAuthToken).not.toHaveBeenCalled();
    },
  );

  it("trims surrounding token components", async () => {
    await service.isAuthTokenValid(" id . secret ", "short");
    expect(dao.getShortTermAuthToken).toHaveBeenCalledWith("id");
    expect(update).toHaveBeenCalledWith("secret");
  });

  it.each([
    new Error("offline"),
    "offline",
    new DataAccessError("DataAccess Error from AuthDAO: offline"),
  ])("reports a failed renewal %p without validating the token", async (error) => {
    dao.updateAuthToken.mockRejectedValue(error);
    expect(await service.isAuthTokenValid("id.secret", "short")).toEqual({
      valid: false,
      reason: "Failed to update AuthToken: offline",
    });
  });

  it("propagates lookup errors", async () => {
    const error = new Error("read failed");
    dao.getShortTermAuthToken.mockRejectedValue(error);
    await expect(service.isAuthTokenValid("id.secret", "short")).rejects.toBe(error);
    expect(dao.updateAuthToken).not.toHaveBeenCalled();
  });
});

describe("AuthService revocation", () => {
  it.each(["short", "long"] as const)(
    "revokes a matching %s token for one day of cleanup retention",
    async (type) => {
      await service.revokeAuthToken("id.secret", type);
      expect(
        type === "short" ? dao.getShortTermAuthToken : dao.getLongTermAuthToken,
      ).toHaveBeenCalledWith("id");
      expect(dao.updateAuthToken).toHaveBeenCalledWith(
        expect.objectContaining({ revokedAt: new Date(now), ttlAt: now + day }),
      );
    },
  );

  it.each([
    null,
    makeToken({ hashedToken: "other" }),
    makeToken({ revokedAt: new Date(now - day) }),
  ])("does not rewrite missing, mismatched or already revoked tokens %p", async (token) => {
    dao.getShortTermAuthToken.mockResolvedValue(token);
    await service.revokeAuthToken("id.secret", "short");
    expect(dao.updateAuthToken).not.toHaveBeenCalled();
  });

  it("propagates revocation write failures", async () => {
    const error = new Error("write failed");
    dao.updateAuthToken.mockRejectedValue(error);
    await expect(service.revokeAuthToken("id.secret", "short")).rejects.toBe(error);
  });

  it("rejects a missing user ID before querying all long-term tokens", async () => {
    await expect(service.revokeAllLongTermAuthTokens(undefined)).rejects.toMatchObject({
      code: "AuthService",
    });
    expect(dao.getAllActiveLongTermAuthTokens).not.toHaveBeenCalled();
  });

  it.each([0, 1, 3])("revokes and persists all %i active long-term tokens", async (count) => {
    const tokens = Array.from({ length: count }, (_, i) =>
      makeToken({ tokenId: String(i), type: "long" }),
    );
    dao.getAllActiveLongTermAuthTokens.mockResolvedValue(tokens);
    await service.revokeAllLongTermAuthTokens("user");
    expect(dao.getAllActiveLongTermAuthTokens).toHaveBeenCalledWith("user");
    expect(dao.updateMultipleAuthTokens).toHaveBeenCalledWith(tokens);
    tokens.forEach((token) =>
      expect(token).toMatchObject({ revokedAt: new Date(now), ttlAt: now + day }),
    );
  });

  it.each(["read", "write"])("propagates bulk revocation %s failures", async (boundary) => {
    const error = new Error("bulk failure");
    if (boundary === "read") dao.getAllActiveLongTermAuthTokens.mockRejectedValue(error);
    else dao.updateMultipleAuthTokens.mockRejectedValue(error);
    await expect(service.revokeAllLongTermAuthTokens("user")).rejects.toBe(error);
  });
});

describe("AuthService additional error and revocation boundaries", () => {
  it("preserves a DAO error message that has no prefix or colon", async () => {
    dao.createAuthToken.mockRejectedValue(new DataAccessError("database unavailable"));
    await expect(service.createShortTermAuthToken("user")).rejects.toThrow(
      "Failed to create short term auth token: database unavailable",
    );
  });

  it.each(["", "id", ".secret", "id.", "id.secret.extra", " .secret", "id. "])(
    "rejects malformed revocation credential %j before reading or writing",
    async (credential) => {
      await expect(service.revokeAuthToken(credential, "long")).rejects.toMatchObject({
        code: "AuthService",
      });
      expect(dao.getLongTermAuthToken).not.toHaveBeenCalled();
      expect(dao.updateAuthToken).not.toHaveBeenCalled();
    },
  );

  it("propagates revocation lookup failures", async () => {
    const error = new Error("lookup failed");
    dao.getLongTermAuthToken.mockRejectedValue(error);
    await expect(service.revokeAuthToken("id.secret", "long")).rejects.toBe(error);
    expect(dao.updateAuthToken).not.toHaveBeenCalled();
  });

  it("accepts a token one millisecond before its expiration", async () => {
    dao.getShortTermAuthToken.mockResolvedValue(makeToken({ expiresAt: new Date(now + 1) }));
    expect(await service.isAuthTokenValid("id.secret", "short")).toMatchObject({ valid: true });
  });

  it("caps a nearly maximum-age token's renewal to the one remaining millisecond", async () => {
    dao.getLongTermAuthToken.mockResolvedValue(
      makeToken({ createdAt: new Date(now - 30 * day + 1), type: "long" }),
    );
    await service.isAuthTokenValid("id.secret", "long");
    expect(dao.updateAuthToken).toHaveBeenCalledWith(
      expect.objectContaining({ expiresAt: new Date(now + 1), ttlAt: now + 1 + day }),
    );
  });
});
