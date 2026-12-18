import { Context, createContext } from "react";
import { UserInfo, UserInfoActions } from "./UserInfo";

const defaultUserInfoActions: UserInfoActions = {
  updateUserInfo: () => null,
  clearUserInfo: () => null,
};

export const UserInfoContext = createContext<UserInfo | undefined>(undefined);
export const UserInfoActionsContext: Context<UserInfoActions> =
  createContext<UserInfoActions>(defaultUserInfoActions);
