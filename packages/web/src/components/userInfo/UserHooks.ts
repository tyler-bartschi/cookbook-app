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
  return useContext(UserInfoContext);
};
