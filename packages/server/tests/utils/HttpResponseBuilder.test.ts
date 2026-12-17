/*
Tests for the HttpResponseBuilder

The object predicate is mocked so these tests isolate HTTP response construction.
*/

import { jest } from "@jest/globals";
import { BaseError } from "../../src/model/errors/BaseError.js";
import { ErrorCode } from "../../src/model/errors/ErrorCode.js";
import { AuthParseError } from "../../src/model/errors/error-code/AuthParseError.js";
import { UserServiceError } from "../../src/model/errors/informative-error-code/UserServiceError.js";
import {
  APPLICATION_JSON_HEADER,
  DEFAULT_CORS_HEADERS,
} from "../../src/utils/DefaultCorsHeaders.js";
const isObject = jest.fn().mockReturnValue(false);
jest.unstable_mockModule("../../src/utils/IsObject.js", () => ({ isObject }));
const { HttpResponseBuilder } = await import("../../src/utils/HttpResponseBuilder.js");
beforeEach(() => {
  isObject.mockReset().mockReturnValue(false);
});

describe("HttpResponseBuilder", () => {
  describe("buildCustomResponse", () => {
    it("properly builds a custom response with a provided body and header object", () => {
      isObject.mockReturnValue(true);
      const code: number = 406;
      const body = { messsage: "hello" };
      const header = { "x-header": "header" };

      const response = HttpResponseBuilder.buildCustomResponse(code, body, header);

      expect(response).not.toBeNull();
      expect(response.statusCode).toEqual(code);
      expect(response.headers).toStrictEqual({ ...DEFAULT_CORS_HEADERS, ...header });
      expect(response.body).toEqual(JSON.stringify(body));
    });

    it("properly builds a custom response with a provided body but no header", () => {
      isObject.mockReturnValue(true);
      const code: number = 506;
      const body = { message: "goodbye" };

      const response = HttpResponseBuilder.buildCustomResponse(code, body);

      expect(response).not.toBeNull();
      expect(response.statusCode).toEqual(code);
      expect(response.headers).toStrictEqual({ ...DEFAULT_CORS_HEADERS });
      expect(response.body).toEqual(JSON.stringify(body));
    });

    it("properly builds a custom response with a provided header but no body", () => {
      const code: number = 234;
      const header = { "x-header": "random header" };

      const response = HttpResponseBuilder.buildCustomResponse(code, undefined, header);

      expect(response).not.toBeNull();
      expect(response.statusCode).toEqual(code);
      expect(response.headers).toStrictEqual({ ...DEFAULT_CORS_HEADERS, ...header });
      expect(response.body).toBeUndefined();
    });

    it("properly builds a custom response with a string body with and without headers", () => {
      const code: number = 123;
      const header = { "x-header": "random header" };
      const body: string = "hello";

      const response1 = HttpResponseBuilder.buildCustomResponse(code, body, header);
      const response2 = HttpResponseBuilder.buildCustomResponse(code, body);

      expect(response1).not.toBeNull();
      expect(response2).not.toBeNull();
      expect(response1.statusCode).toEqual(code);
      expect(response2.statusCode).toEqual(code);
      expect(response1.body).toEqual(body);
      expect(response2.body).toEqual(body);
      expect(response1.headers).toStrictEqual({ ...DEFAULT_CORS_HEADERS, ...header });
      expect(response2.headers).toStrictEqual({ ...DEFAULT_CORS_HEADERS });
    });

    it("throws when the body is invalid", () => {
      const code: number = 123;
      expect(() => HttpResponseBuilder.buildCustomResponse(code, ["hello"])).toThrow(
        "[buildCustomResponse] >> body must be an object or a string",
      );
    });
  });

  describe("successfulJsonResponse", () => {
    it("properly builds a successful JSON response", () => {
      isObject.mockReturnValue(true);
      const body = { message: "hello" };

      const response = HttpResponseBuilder.successfulJsonResponse(body);

      expect(response.statusCode).toEqual(200);
      expect(response.headers).toStrictEqual({
        ...DEFAULT_CORS_HEADERS,
        ...APPLICATION_JSON_HEADER,
      });
      expect(response.body).toEqual(JSON.stringify(body));
    });

    it("fails when body is not an object", () => {
      const body = [1, 2, 3];

      expect(() => HttpResponseBuilder.successfulJsonResponse(body)).toThrow();
    });
  });

  describe("buildErrorResponse", () => {
    it("generates a generic Error with an Error object", () => {
      const response = HttpResponseBuilder.buildErrorResponse(new Error("hello"));

      expect(response.statusCode).toEqual(500);
      expect(response.headers).toStrictEqual({
        ...DEFAULT_CORS_HEADERS,
        ...APPLICATION_JSON_HEADER,
      });
      expect(response.body).toEqual(JSON.stringify({ message: "hello" }));
    });

    it("generates a generic error with a non-Error object", () => {
      const response = HttpResponseBuilder.buildErrorResponse("hello");

      expect(response.statusCode).toEqual(500);
      expect(response.headers).toStrictEqual({
        ...DEFAULT_CORS_HEADERS,
        ...APPLICATION_JSON_HEADER,
      });
      expect(response.body).toEqual(JSON.stringify({ message: "hello" }));
    });

    it("uses 500 with a generic BaseError", () => {
      const response = HttpResponseBuilder.buildErrorResponse(new AuthParseError("hello"));

      expect(response.statusCode).toEqual(500);
      expect(response.headers).toStrictEqual({
        ...DEFAULT_CORS_HEADERS,
        ...APPLICATION_JSON_HEADER,
      });
      expect(response.body).toEqual(JSON.stringify({ message: "hello" }));
    });

    it("uses the specified code with an informative error code", () => {
      const response = HttpResponseBuilder.buildErrorResponse(new UserServiceError("hello", 300));

      expect(response.statusCode).toEqual(300);
      expect(response.headers).toStrictEqual({
        ...DEFAULT_CORS_HEADERS,
        ...APPLICATION_JSON_HEADER,
      });
      expect(response.body).toEqual(JSON.stringify({ message: "hello" }));
    });
  });
});

describe("HttpResponseBuilder edge cases", () => {
  it.each([null, false, true, 0, 42, [], () => {}])(
    "rejects unsupported custom body %p",
    (body) => {
      expect(() => HttpResponseBuilder.buildCustomResponse(200, body as object)).toThrow(
        "body must be an object or a string",
      );
    },
  );

  it("preserves an empty string body", () => {
    expect(HttpResponseBuilder.buildCustomResponse(204, "").body).toBe("");
  });

  it("preserves numeric and boolean header values", () => {
    expect(
      HttpResponseBuilder.buildCustomResponse(200, undefined, { count: 0, enabled: false }).headers,
    ).toEqual({ count: 0, enabled: false });
  });

  it("reports serialization failure rather than returning a partial response", () => {
    isObject.mockReturnValue(true);
    const body: { circular?: unknown } = {};
    body.circular = body;
    expect(() => HttpResponseBuilder.successfulJsonResponse(body)).toThrow(TypeError);
  });

  it.each([null, undefined, 0, false, { reason: "unknown" }])(
    "formats a non-Error thrown value %p",
    (error) => {
      const response = HttpResponseBuilder.buildErrorResponse(error);
      expect(response.statusCode).toBe(500);
      expect(JSON.parse(response.body!)).toEqual({ message: String(error) });
    },
  );

  it("falls back to 500 for an unknown BaseError code", () => {
    const error = new BaseError("future failure", "FutureCode" as ErrorCode);
    const response = HttpResponseBuilder.buildErrorResponse(error);
    expect(response.statusCode).toBe(500);
    expect(JSON.parse(response.body!)).toEqual({ message: `Unknown error: ${String(error)}` });
  });
});
