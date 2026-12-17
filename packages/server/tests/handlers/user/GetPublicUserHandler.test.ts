import {
  service,
  success,
  failure,
  jsonResponse,
  customResponse,
  errorResponse,
  resetHandlerMocks,
  event,
} from "../../helpers/handlerHarness.js";
const { handler } = await import("../../../src/handlers/user/GetPublicUserHandler.js");
beforeEach(resetHandlerMocks);

describe("GetPublicUserHandler", () => {
  it.each([
    [" USERNAME ", "username"],
    [" UserID ", "userid"],
  ])("normalizes lookup type %j and trims the identifier", async (type, normalized) => {
    const user = { username: "Alice" };
    service.getPublicUser.mockResolvedValue(user);
    expect(await handler(event({ pathParameters: { type, id: " Alice " } }))).toBe(success);
    expect(service.getPublicUser).toHaveBeenCalledWith(normalized, "Alice");
    expect(jsonResponse).toHaveBeenCalledWith({ user });
  });

  it.each([
    [{}, "type path parameter missing"],
    [{ type: "" }, "type path parameter missing"],
    [{ type: "email", id: "a@example.com" }, "type path parameter is incorrect"],
    [{ type: " " }, "type path parameter is incorrect"],
    [{ type: "username" }, "id path parameter missing"],
    [{ type: "username", id: "" }, "id path parameter missing"],
    [{ type: "userid", id: " \t " }, "id path parameter missing"],
  ])("rejects invalid path parameters %j", async (pathParameters, message) => {
    expect(await handler(event({ pathParameters }))).toBe(success);
    expect(customResponse).toHaveBeenCalledWith(
      400,
      { message },
      { "content-type": "application/json" },
    );
    expect(service.getPublicUser).not.toHaveBeenCalled();
  });

  it("handles an event without path parameters", async () => {
    await handler(event());
    expect(customResponse).toHaveBeenCalledWith(
      400,
      { message: "type path parameter missing" },
      { "content-type": "application/json" },
    );
  });

  it.each([new Error("not found"), "failure"])("formats lookup failure %p", async (error) => {
    service.getPublicUser.mockRejectedValue(error);
    expect(await handler(event({ pathParameters: { type: "username", id: "Alice" } }))).toBe(
      failure,
    );
    expect(errorResponse).toHaveBeenCalledWith(error);
    expect(jsonResponse).not.toHaveBeenCalled();
  });
});
