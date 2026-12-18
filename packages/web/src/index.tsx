import "./index.css";
import App from "./App";
import { createRoot } from "react-dom/client";
import UserInfoProvider from "./components/userInfo/UserInfoProvider";
import ToastInfoProvider from "./components/toaster/ToastInfoProvider";

const container = document.getElementById("root")!;
const root = createRoot(container);

root.render(
  <UserInfoProvider>  
    <ToastInfoProvider>
      <App />
    </ToastInfoProvider>
  </UserInfoProvider>
);
