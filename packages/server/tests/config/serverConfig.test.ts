import { jest } from "@jest/globals";
const env = {
  AWS_REGION: "region",
  USERS_DB_NAME: "users",
  LONG_TERM_AUTH_DB_NAME: "long",
  LONG_TERM_AUTH_DB_INDEX_NAME: "long-index",
  SHORT_TERM_AUTH_DB_NAME: "short",
  SHORT_TERM_AUTH_DB_INDEX_NAME: "short-index",
  PROFILE_PICTURE_S3_BUCKET_NAME: "pictures",
  PROFILE_PICTURE_CLOUDFRONT_BASE_URL: "https://cdn.example.com",
};
jest.unstable_mockModule("../../src/config/env.js", () => ({ env }));
const { serverConfig } = await import("../../src/config/serverConfig.js");

it("maps validated environment values and stable database keys to server configuration", () => {
  expect(serverConfig).toEqual({
    general: { awsRegion: "region" },
    users: { tableName: "users", partitionKey: "pk" },
    auth: {
      shortTermTableName: "short",
      shortTermIndexName: "short-index",
      longTermTableName: "long",
      longTermIndexName: "long-index",
      tablePartitionKey: "token_id",
      ttlKey: "ttl_at",
      indexPartitionKey: "user_id",
      indexSortKey: "created_at",
    },
    profilePictures: {
      bucketName: "pictures",
      bucketRegion: "region",
      cloudfrontUrl: "https://cdn.example.com",
    },
  });
});
