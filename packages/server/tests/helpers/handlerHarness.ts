import { jest } from "@jest/globals";
import type { APIGatewayProxyEventV2 } from "aws-lambda";

// Each handler imports only boundary doubles; no service or AWS client is constructed.
export const service = {
  loginUser: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
  registerUser: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
  logoutUser: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
  validateSession: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
  updatePassword: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
  getUser: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
  getPublicUser: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
  updateEmail: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
  updateUsername: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
  updateProfilePicture: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
};
export const parsed = { validated: true };
export const validationError = { statusCode: 400, body: "invalid body" };
export const authError = { statusCode: 401, body: "invalid authorization" };
export const success = { statusCode: 200, body: "success sentinel" };
export const failure = { statusCode: 500, body: "failure sentinel" };
export const validator = jest.fn();
export const authorization = jest.fn();
export const jsonResponse = jest.fn();
export const customResponse = jest.fn();
export const errorResponse = jest.fn();
export const schemas = Object.fromEntries(
  [
    "Login",
    "Register",
    "Logout",
    "UpdatePassword",
    "UpdateEmail",
    "UpdateUsername",
    "UpdateProfilePicture",
  ].map((name) => [`${name}RequestSchema`, { schema: name }]),
);

jest.unstable_mockModule("../../src/handlers/init.js", () => ({
  initServices: () => ({ userService: service }),
}));
jest.unstable_mockModule("../../src/utils/FieldValidator.js", () => ({
  FieldValidator: validator,
}));
jest.unstable_mockModule("../../src/utils/ValidateAuthorizationExists.js", () => ({
  validateAuthorizationExists: authorization,
}));
jest.unstable_mockModule("../../src/utils/HttpResponseBuilder.js", () => ({
  HttpResponseBuilder: {
    successfulJsonResponse: jsonResponse,
    buildCustomResponse: customResponse,
    buildErrorResponse: errorResponse,
  },
}));
jest.unstable_mockModule("@cookbook/shared", () => schemas);

export function resetHandlerMocks() {
  jest.resetAllMocks();
  validator.mockImplementation(function () {
    return { result: { isValid: true, data: parsed, error: null } };
  });
  authorization.mockReturnValue({ exists: true, clientToken: "client-token" });
  jsonResponse.mockReturnValue(success);
  customResponse.mockReturnValue(success);
  errorResponse.mockReturnValue(failure);
  Object.values(service).forEach((method) =>
    method.mockResolvedValue({ result: "service-result" }),
  );
}

export function event(overrides: Partial<APIGatewayProxyEventV2> = {}): APIGatewayProxyEventV2 {
  return {
    body: '{"raw":true}',
    headers: { authorization: "Bearer client-token" },
    ...overrides,
  } as APIGatewayProxyEventV2;
}
