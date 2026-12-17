import { jest } from "@jest/globals";
import * as z from "zod";

const safeParse = jest.fn<(value: unknown) => unknown>();
class RequestError extends Error {
  public status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}
class ValidationError extends Error {
  public status: number;
  constructor(message: string, status: number, options?: ErrorOptions) {
    super(message, options);
    this.status = status;
  }
}
jest.unstable_mockModule("@cookbook/shared", () => ({ ErrorResponseSchema: { safeParse } }));
jest.unstable_mockModule("../../src/net/ClientRequestError", () => ({
  ClientRequestError: RequestError,
}));
jest.unstable_mockModule("../../src/net/ClientResponseValidationError", () => ({
  ClientResponseValidationError: ValidationError,
}));
const { ClientCommunicator } = await import("../../src/net/ClientCommunicator");
const fetchMock = jest.fn<typeof fetch>();
const json = jest.fn<() => Promise<unknown>>();
const parse = jest.fn<(value: unknown) => unknown>();
// Validation is a controlled boundary, not an integration test of shared schemas.
const schema = { parse } as unknown as z.ZodType;
const originalFetch = globalThis.fetch;
let client: InstanceType<typeof ClientCommunicator>;

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock.mockReset();
  json.mockReset().mockResolvedValue({ raw: true });
  parse.mockReset().mockReturnValue({ validated: true });
  safeParse.mockReset().mockReturnValue({ success: false });
  globalThis.fetch = fetchMock;
  respond(200);
  client = new ClientCommunicator("https://api.example.test");
});
afterEach(() => {
  globalThis.fetch = originalFetch;
  jest.restoreAllMocks();
});

function respond(status: number) {
  fetchMock.mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json,
  } as unknown as Response);
}

const methods = ["GET", "POST", "PATCH"] as const;
function request(method: (typeof methods)[number], headers?: Headers) {
  if (method === "GET") return client.makeGetReq("/resource", schema, headers);
  if (method === "POST") return client.makePostReq("/resource", { count: 0 }, schema, headers);
  return client.makePatchReq("/resource", { count: 0 }, schema, headers);
}

describe.each(methods)("ClientCommunicator %s", (method) => {
  it("builds the URL, copies headers and returns the validated output", async () => {
    const headers = new Headers({ Authorization: "Bearer secret", "X-Trace": "trace" });
    const result = await request(method, headers);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://api.example.test/resource");
    expect(options?.method).toBe(method);
    const sentHeaders = options?.headers as Headers;
    expect(sentHeaders).not.toBe(headers);
    expect(sentHeaders.get("Authorization")).toBe("Bearer secret");
    expect(sentHeaders.get("X-Trace")).toBe("trace");
    expect(headers.has("Content-Type")).toBe(false);
    if (method === "GET") {
      expect(options).not.toHaveProperty("body");
      expect(sentHeaders.has("Content-Type")).toBe(false);
    } else {
      expect(options?.body).toBe('{"count":0}');
      expect(sentHeaders.get("Content-Type")).toBe("application/json");
    }
    expect(json).toHaveBeenCalledTimes(1);
    expect(parse).toHaveBeenCalledWith({ raw: true });
    expect(result).toEqual({ validated: true });
  });

  it("works without optional headers", async () => {
    await request(method);
    expect(fetchMock.mock.calls[0]![1]?.headers).toBeInstanceOf(Headers);
  });

  it.each([400, 401, 403, 404, 500])(
    "uses the validated server message for HTTP %s",
    async (status) => {
      respond(status);
      safeParse.mockReturnValue({ success: true, data: { message: "Denied" } });
      await expect(request(method)).rejects.toMatchObject({ message: "Denied", status });
      expect(safeParse).toHaveBeenCalledWith({ raw: true });
      expect(parse).not.toHaveBeenCalled();
    },
  );

  it("uses a fallback message when the error payload is invalid", async () => {
    respond(502);
    await expect(request(method)).rejects.toMatchObject({
      message: "Request failed with status 502",
      status: 502,
    });
  });

  it("keeps the HTTP failure when the error body is malformed JSON", async () => {
    respond(500);
    const cause = new SyntaxError("Unexpected token");
    json.mockRejectedValue(cause);
    jest.spyOn(console, "error").mockImplementation(() => {});
    await expect(request(method)).rejects.toBeInstanceOf(RequestError);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining(
        `make${method === "GET" ? "Get" : method === "POST" ? "Post" : "Patch"}Req`,
      ),
      cause,
    );
  });

  it("wraps malformed successful JSON and retains its cause", async () => {
    const cause = new SyntaxError("Bad JSON");
    json.mockRejectedValue(cause);
    await expect(request(method)).rejects.toMatchObject({
      message: "Malformed JSON response from server",
      status: 200,
      cause,
    });
    expect(parse).not.toHaveBeenCalled();
  });

  it("wraps schema validation errors and retains their cause", async () => {
    const cause = new z.ZodError([]);
    parse.mockImplementation(() => {
      throw cause;
    });
    await expect(request(method)).rejects.toMatchObject({
      message: "The server returned an invalid response",
      status: 200,
      cause,
    });
  });

  it.each([true, false])("propagates non-syntax body read errors (HTTP ok=%s)", async (ok) => {
    respond(ok ? 200 : 500);
    const cause = new TypeError("Body stream failed");
    json.mockRejectedValue(cause);
    await expect(request(method)).rejects.toBe(cause);
  });

  it("propagates an unexpected schema error unchanged", async () => {
    const cause = new Error("Broken validator");
    parse.mockImplementation(() => {
      throw cause;
    });
    await expect(request(method)).rejects.toBe(cause);
  });

  it("propagates a network failure without reading or parsing a response", async () => {
    const cause = new TypeError("Offline");
    fetchMock.mockRejectedValue(cause);
    await expect(request(method)).rejects.toBe(cause);
    expect(json).not.toHaveBeenCalled();
    expect(parse).not.toHaveBeenCalled();
  });
});

describe("ClientCommunicator POST bodies and no-content responses", () => {
  it.each([null, false, 0, "", []].map((value) => ({ value })))(
    "returns a schema-approved boundary value $value unchanged",
    async ({ value }) => {
      parse.mockReturnValue(value);
      await expect(client.makeGetReq("/resource", schema)).resolves.toBe(value);
    },
  );

  it("omits body and content type when the request is undefined", async () => {
    await client.makePostReq("/resource", undefined, schema);
    const options = fetchMock.mock.calls[0]![1]!;
    expect(options).not.toHaveProperty("body");
    expect((options.headers as Headers).has("Content-Type")).toBe(false);
  });

  it.each([{}, { text: 'é & "quoted"', nested: { active: false }, values: [] }])(
    "serializes an object body %p and overrides a conflicting content type",
    async (body) => {
      await client.makePostReq(
        "/resource",
        body,
        schema,
        new Headers({ "Content-Type": "text/plain" }),
      );
      const options = fetchMock.mock.calls[0]![1]!;
      expect(options.body).toBe(JSON.stringify(body));
      expect((options.headers as Headers).get("Content-Type")).toBe("application/json");
    },
  );

  it("rejects an unserializable body before fetching", async () => {
    const body: { self?: unknown } = {};
    body.self = body;
    await expect(client.makePostReq("/resource", body, schema)).rejects.toBeInstanceOf(TypeError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns null for an expected 204 without reading JSON", async () => {
    respond(204);
    await expect(
      client.makePostReq("/logout", undefined, undefined, undefined, true),
    ).resolves.toBeNull();
    expect(json).not.toHaveBeenCalled();
    expect(parse).not.toHaveBeenCalled();
  });

  it.each([200, 201, 202])("rejects HTTP %s when 204 was required", async (status) => {
    respond(status);
    await expect(
      client.makePostReq("/logout", undefined, undefined, undefined, true),
    ).rejects.toMatchObject({
      message: `Expected a 204 No Content response, received a ${status}`,
      status,
    });
    expect(json).not.toHaveBeenCalled();
  });

  it("still handles HTTP errors when expecting no content", async () => {
    respond(401);
    await expect(
      client.makePostReq("/logout", undefined, undefined, undefined, true),
    ).rejects.toBeInstanceOf(RequestError);
    expect(json).toHaveBeenCalled();
  });

  it("does not silently accept a 204 for a required JSON response", async () => {
    respond(204);
    json.mockRejectedValue(new SyntaxError("Empty body"));
    await expect(client.makeGetReq("/resource", schema)).rejects.toBeInstanceOf(ValidationError);
  });

  it("reports a missing schema before reading a JSON response", async () => {
    // JavaScript callers can violate the TypeScript overload.
    await expect(client.makeGetReq("/resource", undefined as unknown as z.ZodType)).rejects.toThrow(
      "A response schema is required for JSON responses",
    );
    expect(json).not.toHaveBeenCalled();
  });

  it("preserves an empty but validated server error message", async () => {
    respond(400);
    safeParse.mockReturnValue({ success: true, data: { message: "" } });
    await expect(client.makeGetReq("/resource", schema)).rejects.toMatchObject({
      message: "",
      status: 400,
    });
  });
});
