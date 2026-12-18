import { useEffect, useState } from "react";
import { useMessageActions, useMessageList } from "./MessageHooks";
import "./Toaster.css";
import { Toast, ToastType } from "./Toast";

interface ToasterProps {
  position: string;
}

const Toaster = ({ position }: ToasterProps) => {
  const messageList = useMessageList();
  const { deleteMessage } = useMessageActions();
  const [bottomOffset, setBottomOffset] = useState(12);

  useEffect(() => {
    const footer = document.querySelector<HTMLElement>(".footer-wrapper");

    const updateOffset = () => {
      const rect = footer?.getBoundingClientRect();
      const viewportHeight = window.innerHeight;

      const footerVisible = rect !== undefined && rect.top < viewportHeight && rect.bottom > 0;

      const footerOverlap = footerVisible ? viewportHeight - rect.top : 0;

      setBottomOffset(footerOverlap + 12);
    };

    updateOffset();

    window.addEventListener("scroll", updateOffset, { passive: true });
    window.addEventListener("resize", updateOffset);

    const observer = new ResizeObserver(updateOffset);
    if (footer) {
      observer.observe(footer);
    }

    observer.observe(document.body);

    return () => {
      window.removeEventListener("scroll", updateOffset);
      window.removeEventListener("resize", updateOffset);
      observer.disconnect();
    };
  }, []);

  return (
    <>
      <div
        className={`toaster-container ${position}`}
        style={position.startsWith("bottom-") ? { bottom: bottomOffset } : undefined}
      >
        {messageList.map((message: Toast) => (
          <Toast
            key={message.id}
            id={message.id}
            title={message.title}
            message={message.text}
            type={message.type}
            expirationMillisecond={message.expirationMillisecond}
            styles={message.styles}
            onClose={() => deleteMessage(message.id)}
          ></Toast>
        ))}
      </div>
    </>
  );
};

interface ToastProps {
  id: string;
  title: string;
  message: string;
  type: ToastType;
  expirationMillisecond: number;
  styles?: string;
  onClose: () => void;
}

const Toast = (props: ToastProps) => {
  const [isLeaving, setIsLeaving] = useState(false);

  useEffect(() => {
    if (props.expirationMillisecond <= 0) {
      return;
    }

    const timeout = window.setTimeout(
      () => setIsLeaving(true),
      Math.max(0, props.expirationMillisecond - Date.now()),
    );

    return () => window.clearTimeout(timeout);
  }, [props.expirationMillisecond]);

  return (
    <>
      <div
        id={props.id}
        className={`toast-wrapper ${props.styles ?? ""}`}
        data-toast-type={props.type}
        data-leaving={isLeaving}
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget && event.animationName === "toast-exit") {
            props.onClose();
          }
        }}
      >
        <div className="toast-content">
          {props.title && <div className="toast-header">{props.title}</div>}
          <div className="toast-body">{props.message}</div>
        </div>

        <button
          type="button"
          className="toast-close"
          aria-label="Dismiss notification"
          onClick={() => setIsLeaving(true)}
        >
          <span aria-hidden="true">x</span>
        </button>
      </div>
    </>
  );
};

export default Toaster;
