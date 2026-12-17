import { AuthDto, UserDto } from "@cookbook/shared";

export type User = UserDto;
export type AuthToken = AuthDto;

export interface UserInfo {
  user: User | null;
  authToken: AuthToken | null;
}

export interface UserInfoActions {
  updateUserInfo: (
    user: User | null,
    shortTermAuthToken: AuthToken | null,
    longTermAuthToken: AuthToken | null,
    rememberMe: boolean,
  ) => void;
  clearUserInfo: () => void;
}
