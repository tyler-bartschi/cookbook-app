import { useCallback, useMemo, useState } from "react";
import { ToastListContext, ToastActionsContext } from "./ToastContext";
import { makeToast, Toast, ToastType } from "./Toast";

interface Props {
  children: React.ReactNode;
}

const ToastInfoProvider: React.FC<Props> = ({ children }) => {
  const [toastList, setToastList] = useState<Toast[]>([]);

  const displayExistingToast = useCallback((toast: Toast) => {
    setToastList((previousList) => [...previousList, toast]);
  }, []);

  const displayToast = useCallback(
    (toastType: ToastType, message: string, duration: number, title?: string, styles?: string) => {
      const toast = makeToast(toastType, message, duration, title, styles);
      displayExistingToast(toast);

      return toast.id;
    },
    [displayExistingToast],
  );

  const deleteToast = useCallback((_toast: string) => {
    setToastList((previousList) => {
      const filtered = previousList.filter((toast) => toast.id !== _toast);
      return filtered;
    });
  }, []);

  const deleteAllToasts = useCallback(() => {
    setToastList([]);
  }, []);

  const toastActions = useMemo(
    () => ({
      displayExistingToast,
      displayToast,
      deleteToast,
      deleteAllToasts,
    }),
    [displayExistingToast, displayToast, deleteToast, deleteAllToasts],
  );

  return (
    <ToastListContext.Provider value={toastList}>
      <ToastActionsContext.Provider value={toastActions}>{children}</ToastActionsContext.Provider>
    </ToastListContext.Provider>
  );
};

export default ToastInfoProvider;
