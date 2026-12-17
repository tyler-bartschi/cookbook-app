import { ClientResponseValidationError } from "../../src/net/ClientResponseValidationError";

describe("ClientResponseValidationError", () => {
  it.each([200, 201, 204])("retains its identity, message and status %s", (status) => {
    const error = new ClientResponseValidationError("Invalid response", status);
    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(ClientResponseValidationError);
    expect(error.name).toBe("ClientResponseValidationError");
    expect(error.message).toBe("Invalid response");
    expect(error.status).toBe(status);
    expect(error.cause).toBeUndefined();
  });

  it.each([new SyntaxError("Bad JSON"), "parse failure", null])(
    "preserves the supplied cause %p",
    (cause) => {
      expect(new ClientResponseValidationError("", 200, { cause }).cause).toBe(cause);
    },
  );

  it("accepts empty options and an empty message", () => {
    const error = new ClientResponseValidationError("", 200, {});
    expect(error.message).toBe("");
    expect(error.cause).toBeUndefined();
  });
});
