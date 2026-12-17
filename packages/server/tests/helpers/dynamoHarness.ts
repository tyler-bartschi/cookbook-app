import { jest } from "@jest/globals";
export const send = jest.fn<(command: unknown) => Promise<Record<string, unknown>>>();
export const documentClient = jest.fn().mockReturnValue({ send });
export const dynamoClient = jest.fn();
export const getCommand = jest.fn(function (input: unknown) {
  return { input, operation: "get" };
});
export const putCommand = jest.fn(function (input: unknown) {
  return { input, operation: "put" };
});
export const updateCommand = jest.fn(function (input: unknown) {
  return { input, operation: "update" };
});
export const queryCommand = jest.fn(function (input: unknown) {
  return { input, operation: "query" };
});
export const transactionCommand = jest.fn(function (input: unknown) {
  return { input, operation: "transaction" };
});
export const parseUser = jest.fn();
export const parseToken = jest.fn();
export const idKey = jest.fn().mockReturnValue("id-key");
export const usernameKey = jest.fn().mockReturnValue("username-key");
export const emailKey = jest.fn().mockReturnValue("email-key");
export const operation = jest.fn(async (run: () => Promise<unknown>) => await run());
export const config = {
  users: { tableName: "users", partitionKey: "pk" },
  auth: {
    shortTermTableName: "short",
    shortTermIndexName: "short-index",
    longTermTableName: "long",
    longTermIndexName: "long-index",
    tablePartitionKey: "token_id",
    indexPartitionKey: "user_id",
    ttlKey: "ttl_at",
  },
};

jest.unstable_mockModule("@aws-sdk/client-dynamodb", () => ({ DynamoDBClient: dynamoClient }));
jest.unstable_mockModule("@aws-sdk/lib-dynamodb", () => ({
  DynamoDBDocumentClient: { from: documentClient },
  GetCommand: getCommand,
  PutCommand: putCommand,
  UpdateCommand: updateCommand,
  QueryCommand: queryCommand,
  TransactWriteCommand: transactionCommand,
}));
jest.unstable_mockModule("../../src/config/serverConfig.js", () => ({ serverConfig: config }));
jest.unstable_mockModule("../../src/model/entity/User.js", () => ({ User: { toUser: parseUser } }));
jest.unstable_mockModule("../../src/model/entity/AuthToken.js", () => ({
  AuthToken: { toAuthToken: parseToken },
}));
jest.unstable_mockModule("../../src/utils/UserUtils.js", () => ({
  createUserIdPK: idKey,
  createUsernamePK: usernameKey,
  createUserEmailPK: emailKey,
}));
jest.unstable_mockModule("../../src/dao/dynamo/BaseDynamoDao.js", () => ({
  BaseDynamoDao: class {
    protected doFailureReportingOperation = operation;
  },
}));

export function resetDynamoMocks() {
  jest.clearAllMocks();
  send.mockReset().mockResolvedValue({});
  parseUser.mockReset();
  parseToken.mockReset();
  jest.spyOn(crypto, "randomUUID").mockReturnValue("00000000-0000-4000-8000-000000000000");
}
