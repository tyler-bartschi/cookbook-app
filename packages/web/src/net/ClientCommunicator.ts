import * as z from "zod";
import { ErrorResponseSchema } from "@cookbook/shared";
import { ClientRequestError } from "./ClientRequestError";
import { ClientResponseValidationError } from "./ClientResponseValidationError";

export class ClientCommunicator {
  private readonly SERVER_URL: string;

  public constructor(SERVER_URL: string) {
    this.SERVER_URL = SERVER_URL;
  }
  // POST, GET, PATCH

  // requires a JSON response
  public async makePostReq<REQ extends object, SCHEMA extends z.ZodType>(
    endpoint: string,
    req: REQ | undefined,
    responseSchema: SCHEMA,
    headers?: Headers,
    expectNull?: false,
  ): Promise<z.output<SCHEMA>>;

  // requires a 204: No Content response
  public async makePostReq<REQ extends object>(
    endpoint: string,
    req: REQ | undefined,
    responseSchema: undefined,
    headers: Headers | undefined,
    expectNull: true,
  ): Promise<null>;

  public async makePostReq<REQ extends object, SCHEMA extends z.ZodType>(
    endpoint: string,
    req: REQ | undefined,
    responseSchema: SCHEMA | undefined,
    headers?: Headers,
    expectNull: boolean = false,
  ): Promise<z.output<SCHEMA> | null> {
    // Server facade must provide authorization header with AuthToken when required
    const reqHeaders: Headers = new Headers(headers);

    const body: BodyInit | undefined = req === undefined ? undefined : JSON.stringify(req);

    if (body !== undefined) {
      reqHeaders.set("Content-Type", "application/json");
    }

    const url = this.getUrl(endpoint);
    const params = this.getParams("POST", reqHeaders, body);

    const response = await fetch(url, params);

    return await this.parseResponse(response, responseSchema, "makePostReq", expectNull);
  }

  public async makeGetReq<SCHEMA extends z.ZodType>(
    endpoint: string,
    responseSchema: SCHEMA,
    headers?: Headers,
  ): Promise<z.output<SCHEMA>> {
    const reqHeaders: Headers = new Headers(headers);

    const url = this.getUrl(endpoint);
    const params = this.getParams("GET", reqHeaders);

    const response = await fetch(url, params);

    return await this.parseResponse(response, responseSchema, "makeGetReq");
  }

  public async makePatchReq<REQ extends object, SCHEMA extends z.ZodType>(
    endpoint: string,
    req: REQ,
    responseSchema: SCHEMA,
    headers?: Headers,
  ): Promise<z.output<SCHEMA>> {
    const reqHeaders: Headers = new Headers(headers);

    const body: BodyInit = JSON.stringify(req);
    reqHeaders.set("Content-Type", "application/json");

    const url = this.getUrl(endpoint);
    const params = this.getParams("PATCH", reqHeaders, body);

    const response = await fetch(url, params);

    return await this.parseResponse(response, responseSchema, "makePatchReq");
  }

  // JSON response
  private async parseResponse<SCHEMA extends z.ZodType>(
    response: Response,
    responseSchema: SCHEMA,
    callingFunction: string,
    expectNull?: false,
  ): Promise<z.output<SCHEMA>>;

  // JSON and null response, supporting parameter forwarding from makePostReq
  private async parseResponse<SCHEMA extends z.ZodType>(
    response: Response,
    responseSchema: SCHEMA | undefined,
    callingFunction: string,
    expectNull: boolean,
  ): Promise<z.output<SCHEMA> | null>;

  private async parseResponse<SCHEMA extends z.ZodType>(
    response: Response,
    responseSchema: SCHEMA | undefined,
    callingFunction: string,
    expectNull: boolean = false,
  ): Promise<z.output<SCHEMA> | null> {
    if (!response.ok) {
      let errorResult;

      try {
        errorResult = ErrorResponseSchema.safeParse(await response.json());
      } catch (error: unknown) {
        if (error instanceof SyntaxError) {
          console.error(`Parse error in ${callingFunction}, response code is not OK:`, error);
        } else {
          throw error;
        }
      }

      if (errorResult?.success) {
        throw new ClientRequestError(errorResult.data.message, response.status);
      }

      throw new ClientRequestError(
        `Request failed with status ${response.status}`,
        response.status,
      );
    }

    if (expectNull) {
      if (response.status !== 204) {
        throw new ClientResponseValidationError(
          `Expected a 204 No Content response, received a ${response.status}`,
          response.status,
        );
      }

      return null;
    }

    if (responseSchema === undefined) {
      throw new Error("A response schema is required for JSON responses");
    }

    let responseBody: unknown;
    try {
      responseBody = await response.json();
    } catch (error: unknown) {
      if (error instanceof SyntaxError) {
        throw new ClientResponseValidationError(
          "Malformed JSON response from server",
          response.status,
          {
            cause: error,
          },
        );
      }

      throw error;
    }

    try {
      return responseSchema.parse(responseBody);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        throw new ClientResponseValidationError(
          "The server returned an invalid response",
          response.status,
          {
            cause: error,
          },
        );
      }

      throw error;
    }
  }

  private getUrl(endpoint: string): string {
    return this.SERVER_URL + endpoint;
  }

  private getParams(method: string, headers?: Headers, body?: BodyInit): RequestInit {
    const params: RequestInit = { method: method };

    if (headers) {
      params.headers = headers;
    }

    if (body) {
      params.body = body;
    }

    return params;
  }
}

// example error handling from ClientCommunicator with the ClientResponseValidationError
// if (error instanceof ClientRequestError) {
//   setSubmitError(error.message);
// } else if (error instanceof ClientResponseValidationError) {
//   setSubmitError("The server returned an unexpected response.");
// }
