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
const { handler } = await import("../../../src/handlers/auth/RegisterHandler.js");
beforeEach(resetHandlerMocks);

describe("RegisterHandler", () => {
  it("validates the body with its request schema before invoking the service", async () => {
    const output = { result: "sentinel" };
    service.registerUser.mockResolvedValue(output);
    expect(await handler(event())).toBe(success);
    expect(validator).toHaveBeenCalledWith('{"raw":true}', schemas.RegisterRequestSchema);
    expect(service.registerUser).toHaveBeenCalledWith(parsed);
    expect(customResponse).toHaveBeenCalledWith(201, output, {
      "content-type": "application/json",
    });
  });

  it("returns validation failures without calling the service", async () => {
    validator.mockImplementation(function () {
      return { result: { isValid: false, data: null, error: validationError } };
    });
    expect(await handler(event())).toBe(validationError);
    expect(service.registerUser).not.toHaveBeenCalled();
    expect(authorization).not.toHaveBeenCalled();
  });

  it("uses the documented default body when the event has no body", async () => {
    const input = event();
    delete input.body;
    await handler(input);
    expect(validator).toHaveBeenCalledWith("", schemas.RegisterRequestSchema);
  });

  it.each([new Error("service failed"), "non-Error failure"])(
    "formats a service rejection: %p",
    async (error) => {
      service.registerUser.mockRejectedValue(error);
      expect(await handler(event())).toBe(failure);
      expect(errorResponse).toHaveBeenCalledWith(error);
      expect(jsonResponse).not.toHaveBeenCalled();
      expect(customResponse).not.toHaveBeenCalled();
    },
  );
});
