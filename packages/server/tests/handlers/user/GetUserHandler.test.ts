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
const { handler } = await import("../../../src/handlers/user/GetUserHandler.js");
beforeEach(resetHandlerMocks);

describe("GetUserHandler", () => {
  it("retrieves the authenticated user using the extracted token", async () => {
    const user = { username: "Alice" };
    service.getUser.mockResolvedValue(user);
    expect(await handler(event())).toBe(success);
    expect(authorization).toHaveBeenCalledWith("Bearer client-token");
    expect(service.getUser).toHaveBeenCalledWith("client-token");
    expect(jsonResponse).toHaveBeenCalledWith({ user });
  });

  it.each([{}, { authorization: "invalid" }])(
    "rejects invalid authorization %j",
    async (headers) => {
      authorization.mockReturnValue({ exists: false, error: authError });
      expect(await handler(event({ headers }))).toBe(authError);
      expect(service.getUser).not.toHaveBeenCalled();
    },
  );

  it.each([new Error("expired"), "failed"])("formats service failure %p", async (error) => {
    service.getUser.mockRejectedValue(error);
    expect(await handler(event())).toBe(failure);
    expect(errorResponse).toHaveBeenCalledWith(error);
    expect(jsonResponse).not.toHaveBeenCalled();
  });
});
