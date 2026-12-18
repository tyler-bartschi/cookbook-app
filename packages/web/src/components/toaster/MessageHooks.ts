import { useContext } from "react";
import { ToastActionsContext, ToastListContext } from "./ToastContext";
import { Toast, ToastType } from "./Toast";

interface MessageActions {
  displayInfoMessage: (message: string, duration?: number, styles?: string) => string;
  displayErrorMessage: (message: string, duration?: number, styles?: string) => string;
  deleteMessage: (messageId: string) => void;
  deleteAllMessages: () => void;
}

export const useMessageActions = (): MessageActions => {
  const { displayToast, deleteToast, deleteAllToasts } = useContext(ToastActionsContext);

  return {
    displayInfoMessage: (message: string, duration: number = 3600, styles?: string) =>
      displayToast(ToastType.Info, message, duration, undefined, styles),
    displayErrorMessage: (message: string, duration: number = 3600, styles?: string) =>
      displayToast(ToastType.Error, message, duration, undefined, styles),
    deleteMessage: deleteToast,
    deleteAllMessages: deleteAllToasts,
  };
};

export const useMessageList = (): Toast[] => {
  return useContext(ToastListContext);
};
