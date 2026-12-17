import { extractClientToken } from "../../src/utils/ExtractClientToken.js";

describe("extractClientToken", () => {
  it.each(["id.secret", "a.b.c", "token with spaces"])(
    "extracts %j after the exact Bearer prefix",
    (token) => {
      expect(extractClientToken(`Bearer ${token}`)).toBe(token);
    },
  );

  it.each([
    "",
    "token",
    "bearer token",
    "BEARER token",
    " Bearer token",
    "Bearer",
    "Bearer\ttoken",
    "Basic token",
  ])("rejects an unsupported prefix %j", (header) => {
    expect(extractClientToken(header)).toBeUndefined();
  });

  it("returns the empty suffix for an empty Bearer credential", () => {
    expect(extractClientToken("Bearer ")).toBe("");
  });
});
