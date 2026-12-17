import { jest } from "@jest/globals";
const get = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const schema = {};
class RequestError extends Error {}
class ValidationError extends Error {}
const communicator = jest.fn(function () {
  return { makeGetReq: get };
});
jest.unstable_mockModule("../../src/net/ClientCommunicator", () => ({
  ClientCommunicator: communicator,
}));
jest.unstable_mockModule("../../src/net/ClientRequestError", () => ({
  ClientRequestError: RequestError,
}));
jest.unstable_mockModule("../../src/net/ClientResponseValidationError", () => ({
  ClientResponseValidationError: ValidationError,
}));
jest.unstable_mockModule("@cookbook/shared", () => ({ SessionResponseSchema: schema }));
const { server } = await import("../../src/net/ServerFacade");

beforeEach(() => {
  get.mockReset();
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe("ServerFacade.getSession", () => {
  it("requests the session with a bearer token and maps the returned user and short token", async () => {
    const user = { userId: "user" };
    const shortTermAuth = { authToken: "short" };
    get.mockResolvedValue({ user, shortTermAuth });
    const result = await server.getSession("long-token");
    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith("/auth/session", schema, expect.any(Headers));
    expect((get.mock.calls[0]![2] as Headers).get("Authorization")).toBe("Bearer long-token");
    expect(result.user).toBe(user);
    expect(result.authToken).toBe(shortTermAuth);
    expect(console.error).not.toHaveBeenCalled();
  });

  it("uses the token from each request without retaining earlier authorization", async () => {
    get.mockResolvedValue({ user: {}, shortTermAuth: {} });
    await server.getSession("first");
    await server.getSession("second");
    expect((get.mock.calls[0]![2] as Headers).get("Authorization")).toBe("Bearer first");
    expect((get.mock.calls[1]![2] as Headers).get("Authorization")).toBe("Bearer second");
  });

  it("returns signed-out state without logging an expected HTTP rejection", async () => {
    get.mockRejectedValue(new RequestError("Unauthorized"));
    await expect(server.getSession("expired")).resolves.toEqual({ user: null, authToken: null });
    expect(console.error).not.toHaveBeenCalled();
  });

  it("returns signed-out state and logs a response validation failure", async () => {
    get.mockRejectedValue(new ValidationError("Invalid session response"));
    await expect(server.getSession("token")).resolves.toEqual({ user: null, authToken: null });
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("Invalid session response"));
  });

  it.each([new TypeError("Offline"), "unexpected", null, undefined])(
    "returns signed-out state and logs an unexpected failure %p",
    async (error) => {
      get.mockRejectedValue(error);
      await expect(server.getSession("token")).resolves.toEqual({ user: null, authToken: null });
      expect(console.error).toHaveBeenCalledWith(expect.stringContaining("unanticipated error"));
    },
  );
});
