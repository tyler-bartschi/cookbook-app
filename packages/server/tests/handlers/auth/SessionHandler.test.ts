import {
  service,
  authError,
  success,
  failure,
  authorization,
  jsonResponse,
  errorResponse,
  resetHandlerMocks,
  event,
} from "../../helpers/handlerHarness.js";
const { handler } = await import("../../../src/handlers/auth/SessionHandler.js");
beforeEach(resetHandlerMocks);

describe("SessionHandler", () => {
  it("exchanges the long-term token and returns a user and short-term token", async () => {
    const userDto = { userId: "id" };
    const shortTermToken = { authToken: "new-token" };
    service.validateSession.mockResolvedValue({ userDto, shortTermToken });
    expect(await handler(event())).toBe(success);
    expect(authorization).toHaveBeenCalledWith("Bearer client-token");
    expect(service.validateSession).toHaveBeenCalledWith("client-token");
    expect(jsonResponse).toHaveBeenCalledWith({ user: userDto, shortTermAuth: shortTermToken });
  });

  it.each([{}, { authorization: "invalid" }])(
    "rejects unusable authorization %j",
    async (headers) => {
      authorization.mockReturnValue({ exists: false, error: authError });
      expect(await handler(event({ headers }))).toBe(authError);
      expect(service.validateSession).not.toHaveBeenCalled();
    },
  );

  it.each([new Error("expired"), "failed"])("formats service failure %p", async (error) => {
    service.validateSession.mockRejectedValue(error);
    expect(await handler(event())).toBe(failure);
    expect(errorResponse).toHaveBeenCalledWith(error);
    expect(jsonResponse).not.toHaveBeenCalled();
  });
});
