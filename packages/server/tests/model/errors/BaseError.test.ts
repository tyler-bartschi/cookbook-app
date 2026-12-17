import { BaseError } from "../../../src/model/errors/BaseError.js";
import { ErrorCode, InformativeErrorCode } from "../../../src/model/errors/ErrorCode.js";

describe("BaseError", () => {
  it.each([ErrorCode.DataAccess, InformativeErrorCode.UserService])(
    "retains the message and code %s",
    (code) => {
      const error = new BaseError("failure", code);
      expect(error).toBeInstanceOf(Error);
      expect(error.message).toBe("failure");
      expect(error.code).toBe(code);
    },
  );

  it("preserves an empty error message", () => {
    expect(new BaseError("", ErrorCode.AuthService).message).toBe("");
  });
});
