import { jest } from "@jest/globals";
import type { AuthToken } from "../../../src/model/entity/AuthToken.js";
import {
  send,
  getCommand,
  putCommand,
  updateCommand,
  queryCommand,
  parseToken,
  operation,
  resetDynamoMocks,
} from "../../helpers/dynamoHarness.js";
const { DynamoAuthDao } = await import("../../../src/dao/dynamo/DynamoAuthDao.js");
const now = Date.parse("2026-06-01T00:00:00.000Z");
const row = {
  token_id: "id",
  token: "hash",
  type: "short",
  user_id: "user",
  last_used_at: "last",
  expires_at: "expires",
  revoked_at: null,
  ttl_at: 123,
};
const toRow = jest.fn().mockReturnValue(row);
const makeToken = (overrides: Partial<AuthToken> = {}) =>
  ({
    tokenId: "id",
    type: "short",
    expiresAt: new Date(now + 1),
    revokedAt: null,
    convertToAuthTokenRow: toRow,
    ...overrides,
  }) as AuthToken;
let dao: InstanceType<typeof DynamoAuthDao>;
beforeEach(() => {
  resetDynamoMocks();
  jest.useFakeTimers().setSystemTime(now);
  dao = new DynamoAuthDao();
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe("DynamoAuthDao single token operations", () => {
  it.each(["short", "long"] as const)(
    "creates a %s token without overwriting an existing ID",
    async (type) => {
      await dao.createAuthToken(makeToken({ type }));
      expect(toRow).toHaveBeenCalledTimes(1);
      expect(putCommand).toHaveBeenCalledWith({
        TableName: type,
        Item: row,
        ConditionExpression: "attribute_not_exists(#pk)",
        ExpressionAttributeNames: { "#pk": "token_id" },
      });
      expect(send).toHaveBeenCalledTimes(1);
    },
  );

  it.each(["short", "long"] as const)("retrieves and converts a %s token", async (type) => {
    const token = makeToken({ type });
    send.mockResolvedValue({ Item: row });
    parseToken.mockReturnValue(token);
    expect(
      await (type === "short" ? dao.getShortTermAuthToken("id") : dao.getLongTermAuthToken("id")),
    ).toBe(token);
    expect(getCommand).toHaveBeenCalledWith({ TableName: type, Key: { token_id: "id" } });
    expect(parseToken).toHaveBeenCalledWith(row);
  });

  it.each(["short", "long"] as const)("returns null for a missing %s token", async (type) => {
    expect(
      await (type === "short" ? dao.getShortTermAuthToken("id") : dao.getLongTermAuthToken("id")),
    ).toBeNull();
    expect(parseToken).not.toHaveBeenCalled();
  });

  it.each(["short", "long"] as const)(
    "updates only mutable %s-token fields with an existence condition",
    async (type) => {
      await dao.updateAuthToken(makeToken({ type }));
      expect(updateCommand).toHaveBeenCalledWith({
        TableName: type,
        Key: { token_id: "id" },
        ConditionExpression: "attribute_exists(#token_id)",
        UpdateExpression:
          "SET #last_used_at = :last_used_at, #expires_at = :expires_at, #revoked_at = :revoked_at, #ttl_at = :ttl_at",
        ExpressionAttributeNames: {
          "#token_id": "token_id",
          "#last_used_at": "last_used_at",
          "#expires_at": "expires_at",
          "#revoked_at": "revoked_at",
          "#ttl_at": "ttl_at",
        },
        ExpressionAttributeValues: {
          ":last_used_at": "last",
          ":expires_at": "expires",
          ":revoked_at": null,
          ":ttl_at": 123,
        },
      });
    },
  );

  it.each(["create", "short read", "long read", "update", "query"])(
    "routes %s SDK errors through failure reporting",
    async (action) => {
      const error = new Error("SDK failed");
      send.mockRejectedValue(error);
      const result =
        action === "create"
          ? dao.createAuthToken(makeToken())
          : action === "update"
            ? dao.updateAuthToken(makeToken())
            : action === "short read"
              ? dao.getShortTermAuthToken("id")
              : action === "long read"
                ? dao.getLongTermAuthToken("id")
                : dao.getAllActiveShortTermAuthTokens("user");
      await expect(result).rejects.toBe(error);
      expect(operation).toHaveBeenCalledWith(expect.any(Function), "AuthDAO");
    },
  );
});

describe("DynamoAuthDao active token pagination", () => {
  it.each(["short", "long"] as const)(
    "uses the %s table and index, follows cursors and filters inactive tokens",
    async (type) => {
      const active = makeToken({ tokenId: "active" });
      const expired = makeToken({ expiresAt: new Date(now - 1) });
      const boundary = makeToken({ expiresAt: new Date(now) });
      const revoked = makeToken({ revokedAt: new Date(now - 1) });
      const next = makeToken({ tokenId: "next" });
      const rows = ["active-row", "expired-row", "boundary-row", "revoked-row", "next-row"];
      [active, expired, boundary, revoked, next].forEach((token) =>
        parseToken.mockReturnValueOnce(token),
      );
      send
        .mockResolvedValueOnce({
          Items: rows.slice(0, 4),
          LastEvaluatedKey: { token_id: "cursor" },
        })
        .mockResolvedValueOnce({ Items: rows.slice(4) });
      expect(
        await (type === "short"
          ? dao.getAllActiveShortTermAuthTokens("user")
          : dao.getAllActiveLongTermAuthTokens("user")),
      ).toEqual([active, next]);
      expect(queryCommand).toHaveBeenNthCalledWith(1, {
        TableName: type,
        IndexName: `${type}-index`,
        KeyConditionExpression: "#partition_key = :partition_key",
        ExpressionAttributeNames: { "#partition_key": "user_id" },
        ExpressionAttributeValues: { ":partition_key": "user" },
        Limit: 10,
        ExclusiveStartKey: undefined,
      });
      expect(queryCommand).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ ExclusiveStartKey: { token_id: "cursor" } }),
      );
      rows.forEach((row, i) => expect(parseToken).toHaveBeenNthCalledWith(i + 1, row));
    },
  );

  it.each([{}, { Items: [] }])("returns an empty list for an empty result %j", async (result) => {
    send.mockResolvedValue(result);
    expect(await dao.getAllActiveLongTermAuthTokens("user")).toEqual([]);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("continues through an empty page when a cursor remains", async () => {
    const token = makeToken();
    send
      .mockResolvedValueOnce({ LastEvaluatedKey: { token_id: "cursor" } })
      .mockResolvedValueOnce({ Items: [row] });
    parseToken.mockReturnValue(token);
    expect(await dao.getAllActiveShortTermAuthTokens("user")).toEqual([token]);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("propagates a later-page query failure instead of returning partial results", async () => {
    send
      .mockResolvedValueOnce({ Items: [], LastEvaluatedKey: { token_id: "cursor" } })
      .mockRejectedValueOnce(new Error("page failed"));
    await expect(dao.getAllActiveLongTermAuthTokens("user")).rejects.toThrow("page failed");
  });

  it("reports entity conversion failures", async () => {
    send.mockResolvedValue({ Items: [row] });
    parseToken.mockImplementationOnce(() => {
      throw new Error("malformed row");
    });
    await expect(dao.getAllActiveShortTermAuthTokens("user")).rejects.toThrow("malformed row");
  });
});

describe("DynamoAuthDao bulk updates", () => {
  it("does not issue a write for an empty list", async () => {
    await dao.updateMultipleAuthTokens([]);
    expect(send).not.toHaveBeenCalled();
  });

  it("updates every token across chunk boundaries", async () => {
    const tokens = Array.from({ length: 12 }, () => makeToken());
    await dao.updateMultipleAuthTokens(tokens);
    expect(send).toHaveBeenCalledTimes(12);
  });

  it("limits in-flight writes to five before starting the next chunk", async () => {
    const resolvers: Array<(value: Record<string, unknown>) => void> = [];
    let signalNextChunk!: () => void;
    const nextChunkStarted = new Promise<void>((resolve) => {
      signalNextChunk = resolve;
    });
    send.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvers.push(resolve);
          if (resolvers.length === 6) signalNextChunk();
        }),
    );
    const pending = dao.updateMultipleAuthTokens(Array.from({ length: 6 }, () => makeToken()));
    expect(send).toHaveBeenCalledTimes(5);
    resolvers.slice(0, 5).forEach((resolve) => resolve({}));
    await nextChunkStarted;
    expect(send).toHaveBeenCalledTimes(6);
    resolvers[5]!({});
    await pending;
  });

  it("attempts later chunks and aggregates Error and non-Error failures", async () => {
    send.mockRejectedValueOnce(new Error("first failed")).mockRejectedValueOnce("second failed");
    await expect(
      dao.updateMultipleAuthTokens(Array.from({ length: 6 }, () => makeToken())),
    ).rejects.toMatchObject({
      code: "DataAccess",
      message: "Error updating one or more auth tokens:\nfirst failed\nsecond failed",
    });
    expect(send).toHaveBeenCalledTimes(6);
  });
});

describe("DynamoAuthDao entity boundary failures", () => {
  it.each(["create", "update"])(
    "does not issue SDK requests when %s serialization fails",
    async (action) => {
      const error = new Error("invalid token");
      toRow.mockImplementationOnce(() => {
        throw error;
      });
      await expect(
        action === "create" ? dao.createAuthToken(makeToken()) : dao.updateAuthToken(makeToken()),
      ).rejects.toBe(error);
      expect(send).not.toHaveBeenCalled();
    },
  );

  it.each(["short", "long"] as const)(
    "passes %s token parsing failures through the reporting boundary",
    async (type) => {
      send.mockResolvedValue({ Item: row });
      const error = new Error("invalid stored token");
      parseToken.mockImplementationOnce(() => {
        throw error;
      });
      await expect(
        type === "short" ? dao.getShortTermAuthToken("id") : dao.getLongTermAuthToken("id"),
      ).rejects.toBe(error);
      expect(operation).toHaveBeenCalledWith(expect.any(Function), "AuthDAO");
    },
  );
});
