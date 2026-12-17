import { SessionResponse, SessionResponseSchema } from "@cookbook/shared";
import { UserInfo } from "../components/userInfo/UserInfo";
import { ClientCommunicator } from "./ClientCommunicator";
import { ClientRequestError } from "./ClientRequestError";
import { ClientResponseValidationError } from "./ClientResponseValidationError";

const SERVER_URL: string = "";

class ServerFacade {
  private clientCommunicator = new ClientCommunicator(SERVER_URL);

  /**
   * Attempts to get a saved session, returns empty UserInfo if session no longer valid
   *
   * @param longTermAuthToken long term auth token identifiying the session
   * @returns Populated UserInfo if valid, null-filled UserInfo if not
   */
  public async getSession(longTermAuthToken: string): Promise<UserInfo> {
    try {
      const headers = new Headers();
      headers.set("Authorization", `Bearer ${longTermAuthToken}`);
      const response: SessionResponse = await this.clientCommunicator.makeGetReq(
        "/auth/session",
        SessionResponseSchema,
        headers,
      );
      return {
        user: response.user,
        authToken: response.shortTermAuth,
      };
    } catch (error: unknown) {
      if (error instanceof ClientResponseValidationError) {
        console.error(
          `[ServerFacade.getSession] client failed to parse server response (ClientResponseValidationError): ${error.message}`,
        );
      }

      if (!(error instanceof ClientRequestError)) {
        console.error(`[ServerFacade.getSession] client produced unanticipated error ${error}`);
      }

      return {
        user: null,
        authToken: null,
      };
    }
  }
}

export const server = new ServerFacade();
