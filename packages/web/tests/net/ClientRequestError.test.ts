import { ClientRequestError } from "../../src/net/ClientRequestError";

describe("ClientRequestError", () => {
  it.each([400, 401, 404, 500])("retains the message and HTTP status %s", (status) => {
    const error = new ClientRequestError("Request denied", status);
    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(ClientRequestError);
    expect(error.name).toBe("ClientRequestError");
    expect(error.message).toBe("Request denied");
    expect(error.status).toBe(status);
    expect(error.stack).toContain("Request denied");
  });

  it("preserves an empty message", () => {
    expect(new ClientRequestError("", 400).message).toBe("");
  });
});
