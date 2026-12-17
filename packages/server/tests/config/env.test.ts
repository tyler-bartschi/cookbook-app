import { jest } from "@jest/globals";
const keys = [
  "AWS_REGION",
  "USERS_DB_NAME",
  "LONG_TERM_AUTH_DB_NAME",
  "LONG_TERM_AUTH_DB_INDEX_NAME",
  "SHORT_TERM_AUTH_DB_NAME",
  "SHORT_TERM_AUTH_DB_INDEX_NAME",
  "PROFILE_PICTURE_S3_BUCKET_NAME",
  "PROFILE_PICTURE_CLOUDFRONT_BASE_URL",
];
const originalEnv = { ...process.env };
beforeEach(() => {
  jest.resetModules();
  keys.forEach((key) => delete process.env[key]);
  process.env.PROFILE_PICTURE_CLOUDFRONT_BASE_URL = "https://cdn.example.com";
});
afterEach(() => {
  process.env = { ...originalEnv };
});

describe("environment configuration", () => {
  it("supplies documented local defaults without requiring credentials", async () => {
    const { env } = await import("../../src/config/env.js");
    expect(env).toEqual({
      AWS_REGION: "us-east-1",
      USERS_DB_NAME: "cookbook_users",
      LONG_TERM_AUTH_DB_NAME: "cookbook_long_term_auth",
      LONG_TERM_AUTH_DB_INDEX_NAME: "cookbook_long_term_auth_index",
      SHORT_TERM_AUTH_DB_NAME: "cookbook_short_term_auth",
      SHORT_TERM_AUTH_DB_INDEX_NAME: "cookbook_short_term_auth_index",
      PROFILE_PICTURE_S3_BUCKET_NAME: "cookbook-profile-pictures-bartschi",
      PROFILE_PICTURE_CLOUDFRONT_BASE_URL: "https://cdn.example.com",
    });
  });

  it("honors explicit environment values", async () => {
    const expected = Object.fromEntries(
      keys.map((key) => [
        key,
        key === "PROFILE_PICTURE_CLOUDFRONT_BASE_URL"
          ? "https://custom.example.com/base"
          : `custom-${key}`,
      ]),
    );
    Object.assign(process.env, expected);
    expect((await import("../../src/config/env.js")).env).toEqual(expected);
  });

  it.each(keys)("rejects an explicitly empty %s", async (key) => {
    process.env[key] = "";
    await expect(import("../../src/config/env.js")).rejects.toThrow();
  });

  it.each([undefined, "not a URL"])("rejects missing or malformed CDN URL %j", async (url) => {
    if (url === undefined) delete process.env.PROFILE_PICTURE_CLOUDFRONT_BASE_URL;
    else process.env.PROFILE_PICTURE_CLOUDFRONT_BASE_URL = url;
    await expect(import("../../src/config/env.js")).rejects.toThrow();
  });
});
