import { useContext } from "react";
import { UserInfo, UserInfoActions } from "./UserInfo";
import { UserInfoActionsContext, UserInfoContext } from "./UserInfoContext";

export const useUserInfoActions = (): UserInfoActions => {
  const { updateUserInfo, clearUserInfo } = useContext(UserInfoActionsContext);

  return {
    updateUserInfo,
    clearUserInfo,
  };
};

export const useUserInfo = (): UserInfo => {
  const info: UserInfo | undefined = useContext(UserInfoContext);

  if (info === undefined) {
    throw new Error("UserInfoContext must be used from within the UserInfoProvider");
  }

  return info;
};
