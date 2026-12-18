import { jest } from "@jest/globals";
import type { ReactElement } from "react";

const render = jest.fn<(node: ReactElement) => void>();
const createRoot = jest.fn<
  (container: Element | DocumentFragment | null) => { render: typeof render }
>(() => ({ render }));
const App = () => null;
const UserInfoProvider = () => null;
const ToastInfoProvider = () => null;
jest.unstable_mockModule("react-dom/client", () => ({ createRoot }));
jest.unstable_mockModule("../src/App", () => ({ default: App }));
jest.unstable_mockModule("../src/components/userInfo/UserInfoProvider", () => ({
  default: UserInfoProvider,
}));
jest.unstable_mockModule("../src/components/toaster/ToastInfoProvider", () => ({
  default: ToastInfoProvider,
}));

beforeEach(() => {
  jest.resetModules();
  jest.clearAllMocks();
  createRoot.mockImplementation(() => ({ render }));
  document.body.innerHTML = '<div id="root"></div>';
});
afterEach(() => {
  document.body.innerHTML = "";
});

describe("web entry point", () => {
  it("creates one React root in the existing mount container", async () => {
    const container = document.getElementById("root");
    await import("../src/index");
    expect(createRoot).toHaveBeenCalledTimes(1);
    expect(createRoot).toHaveBeenCalledWith(container);
    expect(render).toHaveBeenCalledTimes(1);
  });

  it("wraps App in the user info and toast info providers before rendering", async () => {
    await import("../src/index");
    const element = render.mock.calls[0]![0] as ReactElement<{ children: ReactElement }>;
    expect(element.type).toBe(UserInfoProvider);
    const toastProvider = element.props.children as ReactElement<{ children: ReactElement }>;
    expect(toastProvider.type).toBe(ToastInfoProvider);
    expect(toastProvider.props.children.type).toBe(App);
  });

  it("propagates root initialization failures without attempting to render", async () => {
    const failure = new Error("Unable to initialize root");
    createRoot.mockImplementation(() => {
      throw failure;
    });
    await expect(import("../src/index")).rejects.toBe(failure);
    expect(render).not.toHaveBeenCalled();
  });
});
