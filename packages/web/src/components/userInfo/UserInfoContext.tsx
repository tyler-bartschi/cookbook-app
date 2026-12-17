import { Context, createContext } from "react";
import { UserInfo, UserInfoActions } from "./UserInfo";

export const UserInfoContext = createContext<UserInfo | undefined>(undefined);

const defaultUserInfoActions: UserInfoActions = {
  updateUserInfo: () => null,
  clearUserInfo: () => null,
};

export const UserInfoActionsContext: Context<UserInfoActions> =
  createContext<UserInfoActions>(defaultUserInfoActions);
