import {
  service,
  parsed,
  validationError,
  success,
  failure,
  validator,
  authorization,
  jsonResponse,
  customResponse,
  errorResponse,
  schemas,
  resetHandlerMocks,
  event,
} from "../../helpers/handlerHarness.js";
const { handler } = await import("../../../src/handlers/auth/LoginHandler.js");
beforeEach(resetHandlerMocks);

describe("LoginHandler", () => {
  it("validates the body with its request schema before invoking the service", async () => {
    const output = { result: "sentinel" };
    service.loginUser.mockResolvedValue(output);
    expect(await handler(event())).toBe(success);
    expect(validator).toHaveBeenCalledWith('{"raw":true}', schemas.LoginRequestSchema);
    expect(service.loginUser).toHaveBeenCalledWith(parsed);
    expect(jsonResponse).toHaveBeenCalledWith(output);
  });

  it("returns validation failures without calling the service", async () => {
    validator.mockImplementation(function () {
      return { result: { isValid: false, data: null, error: validationError } };
    });
    expect(await handler(event())).toBe(validationError);
    expect(service.loginUser).not.toHaveBeenCalled();
    expect(authorization).not.toHaveBeenCalled();
  });

  it("uses the documented default body when the event has no body", async () => {
    const input = event();
    delete input.body;
    await handler(input);
    expect(validator).toHaveBeenCalledWith("", schemas.LoginRequestSchema);
  });

  it.each([new Error("service failed"), "non-Error failure"])(
    "formats a service rejection: %p",
    async (error) => {
      service.loginUser.mockRejectedValue(error);
      expect(await handler(event())).toBe(failure);
      expect(errorResponse).toHaveBeenCalledWith(error);
      expect(jsonResponse).not.toHaveBeenCalled();
      expect(customResponse).not.toHaveBeenCalled();
    },
  );
});
