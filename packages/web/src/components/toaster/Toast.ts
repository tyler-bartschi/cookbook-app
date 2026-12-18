import { v4 as uuid } from "uuid";

export enum ToastType {
  Success = "Success",
  Error = "Error",
  Info = "Info",
  Warning = "Warning",
  Other = "",
}

export interface Toast {
  id: string;
  title: string;
  text: string;
  type: ToastType;
  expirationMillisecond: number;
  styles: string;
}

export interface ToastActions {
  displayExistingToast: (toast: Toast) => void;
  displayToast: (
    toastType: ToastType,
    message: string,
    duration: number,
    title?: string,
    styles?: string,
  ) => string;
  deleteToast: (_toast: string) => void;
  deleteAllToasts: () => void;
}

export function makeToast(
  type: ToastType,
  text: string,
  deleteAfterMillis: number,
  title?: string,
  styles: string = "",
) {
  return {
    id: uuid(),
    title: title ?? type,
    text: text,
    type: type,
    expirationMillisecond: deleteAfterMillis > 0 ? Date.now() + deleteAfterMillis : 0,
    styles: styles,
  };
}
