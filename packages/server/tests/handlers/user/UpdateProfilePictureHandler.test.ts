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
const { handler } = await import("../../../src/handlers/user/UpdateProfilePictureHandler.js");
beforeEach(resetHandlerMocks);

describe("UpdateProfilePictureHandler", () => {
  it("validates the body with its request schema before invoking the service", async () => {
    const output = { result: "sentinel" };
    service.updateProfilePicture.mockResolvedValue(output);
    expect(await handler(event())).toBe(success);
    expect(validator).toHaveBeenCalledWith(
      '{"raw":true}',
      schemas.UpdateProfilePictureRequestSchema,
    );
    expect(service.updateProfilePicture).toHaveBeenCalledWith("client-token", parsed);
    expect(jsonResponse).toHaveBeenCalledWith({ user: output });
  });

  it("returns validation failures without calling the service", async () => {
    validator.mockImplementation(function () {
      return { result: { isValid: false, data: null, error: validationError } };
    });
    expect(await handler(event())).toBe(validationError);
    expect(service.updateProfilePicture).not.toHaveBeenCalled();
    expect(authorization).not.toHaveBeenCalled();
  });

  it("uses the documented default body when the event has no body", async () => {
    const input = event();
    delete input.body;
    await handler(input);
    expect(validator).toHaveBeenCalledWith("", schemas.UpdateProfilePictureRequestSchema);
  });

  it.each([new Error("service failed"), "non-Error failure"])(
    "formats a service rejection: %p",
    async (error) => {
      service.updateProfilePicture.mockRejectedValue(error);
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
      expect(service.updateProfilePicture).not.toHaveBeenCalled();
    },
  );
});
