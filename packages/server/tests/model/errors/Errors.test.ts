import { jest } from "@jest/globals";
const construction = jest.fn();
class BaseError extends Error {
  constructor(
    message: string,
    public code: string,
  ) {
    super(message);
    construction(message, code);
  }
}
jest.unstable_mockModule("../../../src/model/errors/BaseError.js", () => ({ BaseError }));
import { ErrorCode, InformativeErrorCode } from "../../../src/model/errors/ErrorCode.js";
const { AuthParseError } = await import("../../../src/model/errors/error-code/AuthParseError.js");
const { AuthServiceError } =
  await import("../../../src/model/errors/error-code/AuthServiceError.js");
const { DataAccessError } = await import("../../../src/model/errors/error-code/DataAccessError.js");
const { UserParseError } = await import("../../../src/model/errors/error-code/UserParseError.js");
const { ObjectUploadError } =
  await import("../../../src/model/errors/error-code/ObjectUploadError.js");
const { ObjectDeleteError } =
  await import("../../../src/model/errors/error-code/ObjectDeleteError.js");
const { UserServiceError } =
  await import("../../../src/model/errors/informative-error-code/UserServiceError.js");

beforeEach(() => construction.mockClear());

describe("error contracts", () => {
  it.each([
    [AuthParseError, ErrorCode.AuthParse],
    [AuthServiceError, ErrorCode.AuthService],
    [DataAccessError, ErrorCode.DataAccess],
    [UserParseError, ErrorCode.UserParse],
    [ObjectUploadError, ErrorCode.ObjectUploadError],
    [ObjectDeleteError, ErrorCode.ObjectDeleteError],
  ] as const)("%p retains its message and error code", (ErrorClass, code) => {
    const error = new ErrorClass("failure");
    expect(error).toBeInstanceOf(BaseError);
    expect(error.message).toBe("failure");
    expect(error.code).toBe(code);
    expect(construction).toHaveBeenCalledWith("failure", code);
  });

  it.each([undefined, 400, 401, 409, 500])("UserServiceError retains HTTP status %j", (status) => {
    const error = new UserServiceError("failure", status);
    expect(error.message).toBe("failure");
    expect(error.code).toBe(InformativeErrorCode.UserService);
    expect(construction).toHaveBeenCalledWith("failure", InformativeErrorCode.UserService);
    expect(error.httpCode).toBe(status ?? 500);
  });
});
