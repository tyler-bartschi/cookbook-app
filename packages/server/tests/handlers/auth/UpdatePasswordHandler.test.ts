import {
  service,
  parsed,
  validationError,
  authError,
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
const { handler } = await import("../../../src/handlers/auth/UpdatePasswordHandler.js");
beforeEach(resetHandlerMocks);

describe("UpdatePasswordHandler", () => {
  it("validates the body with its request schema before invoking the service", async () => {
    const output = { result: "sentinel" };
    service.updatePassword.mockResolvedValue(output);
    expect(await handler(event())).toBe(success);
    expect(validator).toHaveBeenCalledWith('{"raw":true}', schemas.UpdatePasswordRequestSchema);
    expect(service.updatePassword).toHaveBeenCalledWith("client-token", parsed);
    expect(jsonResponse).toHaveBeenCalledWith(output);
  });

  it("returns validation failures without calling the service", async () => {
    validator.mockImplementation(function () {
      return { result: { isValid: false, data: null, error: validationError } };
    });
    expect(await handler(event())).toBe(validationError);
    expect(service.updatePassword).not.toHaveBeenCalled();
    expect(authorization).not.toHaveBeenCalled();
  });

  it("uses the documented default body when the event has no body", async () => {
    const input = event();
    delete input.body;
    await handler(input);
    expect(validator).toHaveBeenCalledWith("", schemas.UpdatePasswordRequestSchema);
  });

  it.each([new Error("service failed"), "non-Error failure"])(
    "formats a service rejection: %p",
    async (error) => {
      service.updatePassword.mockRejectedValue(error);
      expect(await handler(event())).toBe(failure);
      expect(errorResponse).toHaveBeenCalledWith(error);
      expect(jsonResponse).not.toHaveBeenCalled();
      expect(customResponse).not.toHaveBeenCalled();
    },
  );

  it.each([{ authorization: "bad" }, {}])(
    "returns authorization failures for headers %j",
    async (headers) => {
      authorization.mockReturnValue({ exists: false, error: authError });
      expect(await handler(event({ headers }))).toBe(authError);
      expect(authorization).toHaveBeenCalledWith(headers.authorization);
      expect(service.updatePassword).not.toHaveBeenCalled();
    },
  );
});
