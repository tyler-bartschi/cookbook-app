import { jest } from "@jest/globals";

const extract = jest.fn<(value: string) => string | undefined>();
const build = jest.fn().mockReturnValue({ statusCode: 401, body: "error" });
jest.unstable_mockModule("../../src/utils/ExtractClientToken.js", () => ({
  extractClientToken: extract,
}));
jest.unstable_mockModule("../../src/utils/HttpResponseBuilder.js", () => ({
  HttpResponseBuilder: { buildCustomResponse: build },
}));
const { validateAuthorizationExists } =
  await import("../../src/utils/ValidateAuthorizationExists.js");

beforeEach(() => {
  jest.clearAllMocks();
  extract.mockReturnValue("id.secret");
});

describe("validateAuthorizationExists", () => {
  it.each([undefined, ""])(
    "rejects missing authorization %j without extracting a token",
    (authorization) => {
      const result = validateAuthorizationExists(authorization);
      expect(result).toEqual({ exists: false, error: { statusCode: 401, body: "error" } });
      expect(extract).not.toHaveBeenCalled();
      expect(build).toHaveBeenCalledWith(
        401,
        { message: "Authorization header not given" },
        { "content-type": "application/json" },
      );
    },
  );

  it.each([undefined, ""])("rejects an unusable extracted token %j", (token) => {
    extract.mockReturnValue(token);
    expect(validateAuthorizationExists("bad header").exists).toBe(false);
    expect(extract).toHaveBeenCalledWith("bad header");
    expect(build).toHaveBeenCalledWith(
      401,
      { message: "Authorization header must begin with 'Bearer' " },
      { "content-type": "application/json" },
    );
  });

  it("returns the extracted token without building an error", () => {
    expect(validateAuthorizationExists("Bearer id.secret")).toEqual({
      exists: true,
      clientToken: "id.secret",
    });
    expect(extract).toHaveBeenCalledWith("Bearer id.secret");
    expect(build).not.toHaveBeenCalled();
  });
});
