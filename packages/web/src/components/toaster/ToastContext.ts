import { createContext } from "react";
import { Toast, ToastActions } from "./Toast";

const defaultToastActions: ToastActions = {
  displayExistingToast: () => null,
  displayToast: () => "",
  deleteToast: () => null,
  deleteAllToasts: () => null,
};

export const ToastListContext = createContext<Toast[]>([]);
export const ToastActionsContext = createContext<ToastActions>(defaultToastActions);
