import { jest } from "@jest/globals";
import type { User } from "../../../src/model/entity/User.js";
import {
  send,
  dynamoClient,
  documentClient,
  getCommand,
  updateCommand,
  transactionCommand,
  parseUser,
  idKey,
  usernameKey,
  emailKey,
  operation,
  resetDynamoMocks,
} from "../../helpers/dynamoHarness.js";
const { DynamoUserDao } = await import("../../../src/dao/dynamo/DynamoUserDao.js");
const userRow = {
  pk: "id-key",
  username: "new-name",
  email: "new@example.com",
  hashed_password: "hash",
  profile_picture_url: "image",
  updated_at: "updated",
};
const usernameRow = { pk: "new-username-key", user_id: "id" };
const emailRow = { pk: "new-email-key", user_id: "id" };
const toUserRow = jest.fn().mockReturnValue(userRow);
const toUsernameRow = jest.fn().mockReturnValue(usernameRow);
const toEmailRow = jest.fn().mockReturnValue(emailRow);
const user = { userId: "id", toUserRow, toUsernameRow, toEmailRow } as unknown as User;
let dao: InstanceType<typeof DynamoUserDao>;
beforeEach(() => {
  resetDynamoMocks();
  dao = new DynamoUserDao();
});
afterEach(() => jest.restoreAllMocks());

describe("DynamoUserDao reads", () => {
  it("uses an injected mock document client", () => {
    expect(dynamoClient).toHaveBeenCalledTimes(1);
    expect(documentClient).toHaveBeenCalledWith(expect.anything());
  });

  it("returns null for a missing ID", async () => {
    expect(await dao.getUserById("id")).toBeNull();
    expect(idKey).toHaveBeenCalledWith("id");
    expect(getCommand).toHaveBeenCalledWith({ TableName: "users", Key: { pk: "id-key" } });
  });

  it("converts the fetched user row at the entity boundary", async () => {
    send.mockResolvedValue({ Item: userRow });
    parseUser.mockReturnValue(user);
    expect(await dao.getUserById("id")).toBe(user);
    expect(parseUser).toHaveBeenCalledWith(userRow);
  });

  it.each(["username", "email"] as const)(
    "resolves a %s lookup before reading the user record",
    async (type) => {
      send
        .mockResolvedValueOnce({ Item: { user_id: "resolved-id" } })
        .mockResolvedValueOnce({ Item: userRow });
      parseUser.mockReturnValue(user);
      expect(
        await (type === "username"
          ? dao.getUserByUsername("lookup")
          : dao.getUserByEmail("lookup")),
      ).toBe(user);
      expect(type === "username" ? usernameKey : emailKey).toHaveBeenCalledWith("lookup");
      expect(getCommand).toHaveBeenNthCalledWith(1, {
        TableName: "users",
        Key: { pk: `${type}-key` },
      });
      expect(idKey).toHaveBeenCalledWith("resolved-id");
      expect(send).toHaveBeenCalledTimes(2);
    },
  );

  it.each(["username", "email"] as const)(
    "returns null when a %s lookup is missing",
    async (type) => {
      expect(
        await (type === "username"
          ? dao.getUserByUsername("lookup")
          : dao.getUserByEmail("lookup")),
      ).toBeNull();
      expect(send).toHaveBeenCalledTimes(1);
      expect(parseUser).not.toHaveBeenCalled();
    },
  );

  it("returns null when a lookup references a missing user", async () => {
    send.mockResolvedValueOnce({ Item: { user_id: "deleted" } }).mockResolvedValueOnce({});
    expect(await dao.getUserByUsername("lookup")).toBeNull();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("routes entity parse failures through the failure-reporting boundary", async () => {
    const error = new Error("bad row");
    send.mockResolvedValue({ Item: userRow });
    parseUser.mockImplementationOnce(() => {
      throw error;
    });
    await expect(dao.getUserById("id")).rejects.toBe(error);
    expect(operation).toHaveBeenCalledWith(expect.any(Function), "UserDao");
  });
});

describe("DynamoUserDao writes", () => {
  it("atomically creates the user and both unique lookup rows", async () => {
    await dao.createUser(user);
    expect(toUserRow).toHaveBeenCalledTimes(1);
    expect(toUsernameRow).toHaveBeenCalledTimes(1);
    expect(toEmailRow).toHaveBeenCalledTimes(1);
    expect(transactionCommand).toHaveBeenCalledWith({
      ClientRequestToken: "00000000-0000-4000-8000-000000000000",
      TransactItems: [userRow, usernameRow, emailRow].map((Item) => ({
        Put: {
          TableName: "users",
          Item,
          ConditionExpression: "attribute_not_exists(#pk)",
          ExpressionAttributeNames: { "#pk": "pk" },
        },
      })),
    });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("updates only password, picture and timestamp and requires an existing user", async () => {
    await dao.updateUser(user);
    expect(updateCommand).toHaveBeenCalledWith({
      TableName: "users",
      Key: { pk: "id-key" },
      ConditionExpression: "attribute_exists(#user_id)",
      UpdateExpression:
        "SET #hashed_password = :hashed_password, #profile_picture_url = :profile_picture_url, #updated_at = :updated_at",
      ExpressionAttributeNames: {
        "#user_id": "pk",
        "#hashed_password": "hashed_password",
        "#profile_picture_url": "profile_picture_url",
        "#updated_at": "updated_at",
      },
      ExpressionAttributeValues: {
        ":hashed_password": "hash",
        ":profile_picture_url": "image",
        ":updated_at": "updated",
      },
    });
  });

  it.each(["username", "email"] as const)(
    "atomically reserves the new %s, updates the user and deletes the previous lookup",
    async (field) => {
      if (field === "username") await dao.updateUsername(user, "old-value");
      else await dao.updateEmail(user, "old-value");
      expect(field === "username" ? usernameKey : emailKey).toHaveBeenCalledWith("old-value");
      expect(transactionCommand).toHaveBeenCalledWith({
        ClientRequestToken: "00000000-0000-4000-8000-000000000000",
        TransactItems: [
          {
            Put: {
              TableName: "users",
              Item: field === "username" ? usernameRow : emailRow,
              ConditionExpression: "attribute_not_exists(#pk)",
              ExpressionAttributeNames: { "#pk": "pk" },
            },
          },
          {
            Update: {
              TableName: "users",
              Key: { pk: "id-key" },
              ConditionExpression: "attribute_exists(#pk)",
              UpdateExpression: `SET #${field} = :${field}, #updated_at = :updated_at`,
              ExpressionAttributeNames: {
                "#pk": "pk",
                [`#${field}`]: field,
                "#updated_at": "updated_at",
              },
              ExpressionAttributeValues: {
                [`:${field}`]: userRow[field],
                ":updated_at": "updated",
              },
            },
          },
          {
            Delete: {
              TableName: "users",
              Key: { pk: `${field}-key` },
              ConditionExpression: "attribute_exists(#pk)",
              ExpressionAttributeNames: { "#pk": "pk" },
            },
          },
        ],
      });
    },
  );

  it.each([
    "getUserById",
    "getUserByUsername",
    "getUserByEmail",
    "createUser",
    "updateUser",
    "updateUsername",
    "updateEmail",
  ] as const)("passes %s SDK failures to the failure-reporting boundary", async (method) => {
    const error = new Error("SDK failed");
    send.mockRejectedValue(error);
    const result =
      method === "getUserById" || method === "getUserByUsername" || method === "getUserByEmail"
        ? dao[method]("id")
        : method === "updateUsername" || method === "updateEmail"
          ? dao[method](user, "old")
          : dao[method](user);
    await expect(result).rejects.toBe(error);
    expect(operation).toHaveBeenCalledWith(expect.any(Function), "UserDao");
  });
});

describe("DynamoUserDao entity boundary failures", () => {
  it.each(["create", "update", "username", "email"])(
    "does not issue SDK requests when %s row conversion fails",
    async (action) => {
      const error = new Error("invalid entity");
      toUserRow.mockImplementationOnce(() => {
        throw error;
      });
      const pending =
        action === "create"
          ? dao.createUser(user)
          : action === "update"
            ? dao.updateUser(user)
            : action === "username"
              ? dao.updateUsername(user, "old")
              : dao.updateEmail(user, "old@example.com");
      await expect(pending).rejects.toBe(error);
      expect(send).not.toHaveBeenCalled();
    },
  );
});
