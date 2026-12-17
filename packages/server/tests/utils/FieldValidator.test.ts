/*
Tests for the FieldValidator class
*/
import { jest } from "@jest/globals";
import * as z from "zod";
import { FieldValidator } from "../../src/utils/FieldValidator.js";
import { DEFAULT_CORS_HEADERS } from "../../src/utils/DefaultCorsHeaders.js";

describe("FieldValidator", () => {
  const baseTestShape = {
    username: z.string().min(3).max(32),
    password: z.string().min(8).max(32),
  };

  const baseTestSchema = z.strictObject({
    ...baseTestShape,
  });

  const baseTestObject = {
    username: "testUsername",
    password: "testPassword",
  };

  const jsonErrorMessage: string = "Invalid JSON request body";
  const validateErrorMessage: string = "Invalid request body";

  it("correctly validates a correct object", () => {
    const validator = new FieldValidator(JSON.stringify(baseTestObject), baseTestSchema);

    assertObjectEqualsData(validator, baseTestObject);
  });

  it("correctly validates an object with additional fields provided as a parameter", () => {
    const testSchemaWithAdditions = z.strictObject({
      ...baseTestShape,
      authToken: z.string(),
    });

    const validator = new FieldValidator(JSON.stringify(baseTestObject), testSchemaWithAdditions, {
      authToken: "testAuthToken",
    });

    assertObjectEqualsData(validator, { ...baseTestObject, authToken: "testAuthToken" });
  });

  it("correctly validates an object with optional fields", () => {
    const testSchemaWithAdditions = z.strictObject({
      ...baseTestShape,
      authToken: z.string().optional(),
    });

    const testObjectWithField = {
      ...baseTestObject,
      authToken: "testAuthToken",
    };

    const validatorOne = new FieldValidator(
      JSON.stringify(testObjectWithField),
      testSchemaWithAdditions,
    );
    const validatorTwo = new FieldValidator(
      JSON.stringify(baseTestObject),
      testSchemaWithAdditions,
    );
    const validatorThree = new FieldValidator(
      JSON.stringify(baseTestObject),
      testSchemaWithAdditions,
      { authToken: "testAuthToken" },
    );

    assertObjectEqualsData(validatorOne, testObjectWithField);
    assertObjectEqualsData(validatorTwo, baseTestObject);
    assertObjectEqualsData(validatorThree, testObjectWithField);
  });

  it("rejects malformed JSON with proper error message", () => {
    let testObjectIncorrect = JSON.stringify(baseTestObject);
    testObjectIncorrect = testObjectIncorrect.slice(0, testObjectIncorrect.length - 1);

    const validator = new FieldValidator(testObjectIncorrect, baseTestSchema);

    assertErrorHasMessageAndCode(validator, 400, jsonErrorMessage);
  });

  it("rejects an object with too many properties", () => {
    const testObjectIncorrect = {
      ...baseTestObject,
      extra: "extra",
    };

    const validatorOne = new FieldValidator(JSON.stringify(testObjectIncorrect), baseTestSchema);
    const validatorTwo = new FieldValidator(JSON.stringify(baseTestObject), baseTestSchema, {
      extra: "extra",
    });

    assertErrorHasMessageAndCode(validatorOne, 400, validateErrorMessage);
    assertErrorHasMessageAndCode(validatorTwo, 400, validateErrorMessage);
  });

  it("rejects an object with too few properties", () => {
    const testSchemaWithAdditions = z.strictObject({
      ...baseTestShape,
      authToken: z.string(),
    });

    const validator = new FieldValidator(JSON.stringify(baseTestObject), testSchemaWithAdditions);

    assertErrorHasMessageAndCode(validator, 400, validateErrorMessage);
  });

  it("rejects an empty object", () => {
    const validator = new FieldValidator("", baseTestSchema);

    assertErrorHasMessageAndCode(validator, 400, jsonErrorMessage);
  });
});

function assertObjectEqualsData<T extends z.ZodType>(
  validator: FieldValidator<T>,
  testObject: unknown,
) {
  const result = validator.result;

  expect(result.isValid).toBe(true);
  expect(result.error).toBeNull();
  expect(result.data).toStrictEqual(testObject);
}

function assertErrorHasMessageAndCode<T extends z.ZodType>(
  validator: FieldValidator<T>,
  expectedCode: number,
  expectedMessage: string,
) {
  const result = validator.result;

  expect(result.isValid).toBe(false);
  expect(result.data).toBeNull();
  expect(result.error?.headers).toBe(DEFAULT_CORS_HEADERS);
  expect(result.error?.statusCode).toBe(expectedCode);
  expect(JSON.parse(result.error?.body ?? "")?.message).toBe(expectedMessage);
}

// Control the schema boundary to exercise parsing, precedence, and result handling independently.
describe("FieldValidator schema boundary", () => {
  it("passes parsed fields to the schema with additional fields taking precedence", () => {
    const safeParse = jest
      .fn()
      .mockReturnValue({ success: true, data: { token: "trusted", normalized: true } });
    const schema = { safeParse } as unknown as z.ZodType;
    const result = new FieldValidator('{"token":"untrusted","value":3}', schema, {
      token: "trusted",
    }).result;
    expect(safeParse).toHaveBeenCalledWith({ token: "trusted", value: 3 });
    expect(result).toEqual({
      isValid: true,
      data: { token: "trusted", normalized: true },
      error: null,
    });
  });

  it("preserves transformations and defaults returned by the schema", () => {
    const data = { username: "alice", enabled: true };
    const safeParse = jest.fn().mockReturnValue({ success: true, data });
    const result = new FieldValidator('{"username":" Alice "}', {
      safeParse,
    } as unknown as z.ZodType).result;
    expect(result.data).toBe(data);
    expect(result.error).toBeNull();
  });

  it("formats multiple nested validation issues without exposing raw input", () => {
    const issues = [
      { path: ["items", 0, "name"], code: "too_small", message: "Too short" },
      { path: [], code: "custom", message: "Invalid body" },
    ];
    const safeParse = jest.fn().mockReturnValue({ success: false, error: { issues } });
    const result = new FieldValidator('{"password":"secret"}', {
      safeParse,
    } as unknown as z.ZodType).result;
    expect(result.isValid).toBe(false);
    expect(result.data).toBeNull();
    const body = JSON.parse(result.error!.body);
    expect(body.message).toBe("Invalid request body");
    expect(JSON.parse(body.error)).toEqual([
      { path: "items.0.name", code: "too_small", message: "Too short" },
      { path: "", code: "custom", message: "Invalid body" },
    ]);
    expect(result.error!.body).not.toContain("secret");
  });

  it.each(["{", "undefined", " ", '{"a":1,}'])(
    "does not invoke the schema for malformed JSON %j",
    (body) => {
      const safeParse = jest.fn();
      const result = new FieldValidator(body, { safeParse } as unknown as z.ZodType).result;
      expect(result.isValid).toBe(false);
      expect(JSON.parse(result.error!.body).message).toBe("Invalid JSON request body");
      expect(safeParse).not.toHaveBeenCalled();
    },
  );

  it("propagates unexpected schema failures", () => {
    const error = new Error("schema failure");
    const safeParse = jest.fn().mockImplementation(() => {
      throw error;
    });
    expect(() => new FieldValidator("{}", { safeParse } as unknown as z.ZodType)).toThrow(error);
  });
});
