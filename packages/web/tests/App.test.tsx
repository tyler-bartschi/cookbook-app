import { jest } from "@jest/globals";
import * as React from "react";
import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { createRenderer } from "./helpers/render";

interface RouteProps {
  path?: string;
  index?: boolean;
  element?: ReactElement;
  children?: ReactNode;
}
const routes = jest.fn<(props: { children: ReactNode }) => null>(() => null);
const browserRouter = jest.fn(({ children }: { children: ReactNode }) => <>{children}</>);
const Route = () => null;
const Navigate = () => null;
const MainLayout = () => null;
const Home = () => null;
const Browse = () => null;
const Search = () => null;
const Post = () => null;
const Ask = () => null;
const Login = () => null;
const Register = () => null;
const toaster = jest.fn<(props: { position: string }) => null>(() => null);
// Control the unfinished authentication state to check both route declarations in isolation.
let authState: boolean | undefined;
jest.unstable_mockModule("react", () => ({
  ...React,
  useState: (initial: boolean) => [authState ?? initial, () => {}],
}));
jest.unstable_mockModule("react-router-dom", () => ({
  BrowserRouter: browserRouter,
  Routes: routes,
  Route,
  Navigate,
}));
jest.unstable_mockModule("../src/components/mainLayout/MainLayout", () => ({
  default: MainLayout,
}));
jest.unstable_mockModule("../src/components/mainPages/Home", () => ({ default: Home }));
jest.unstable_mockModule("../src/components/mainPages/Browse", () => ({ default: Browse }));
jest.unstable_mockModule("../src/components/mainPages/Search", () => ({ default: Search }));
jest.unstable_mockModule("../src/components/mainPages/Post", () => ({ default: Post }));
jest.unstable_mockModule("../src/components/mainPages/Ask", () => ({ default: Ask }));
jest.unstable_mockModule("../src/components/authentication/login/Login", () => ({
  default: Login,
}));
jest.unstable_mockModule("../src/components/authentication/register/Register", () => ({
  default: Register,
}));
// App owns placement; Toaster's observers, timers and message state belong to its own unit.
jest.unstable_mockModule("../src/components/toaster/Toaster", () => ({ default: toaster }));
const { default: App } = await import("../src/App");
const ui = createRenderer();
beforeEach(() => {
  jest.clearAllMocks();
  authState = undefined;
});

function getLayoutRoute() {
  return Children.toArray(routes.mock.lastCall![0].children)[0] as ReactElement<RouteProps>;
}
function getPageRoutes() {
  return Children.toArray(getLayoutRoute().props.children).filter(
    isValidElement,
  ) as ReactElement<RouteProps>[];
}

describe("App notifications", () => {
  it.each([false, true])(
    "renders one bottom-right toaster with authenticated=%s",
    async (authenticated) => {
      authState = authenticated;
      await ui.render(<App />);
      expect(toaster).toHaveBeenCalledTimes(1);
      expect(toaster.mock.calls[0]![0]).toEqual({ position: "bottom-right" });
    },
  );
});

describe("App guest route configuration", () => {
  it("places the current guest routes in a browser router and shared layout", async () => {
    await ui.render(<App />);
    expect(browserRouter).toHaveBeenCalledTimes(1);
    expect(routes).toHaveBeenCalledTimes(1);
    expect(getLayoutRoute().type).toBe(Route);
    expect(getLayoutRoute().props.element?.type).toBe(MainLayout);
  });

  it("uses Home as the index page", async () => {
    await ui.render(<App />);
    const index = getPageRoutes().filter((route) => route.props.index);
    expect(index).toHaveLength(1);
    expect(index[0]!.props.element?.type).toBe(Home);
  });

  it.each([
    ["home", Home],
    ["browse", Browse],
    ["search", Search],
    ["post", Post],
    ["ask", Ask],
    ["login", Login],
    ["register", Register],
  ])("wires /%s to its page component", async (path, component) => {
    await ui.render(<App />);
    const matches = getPageRoutes().filter((route) => route.props.path === path);
    expect(matches).toHaveLength(1);
    expect(matches[0]!.props.element?.type).toBe(component);
  });

  it("redirects unmatched guest paths to /home", async () => {
    await ui.render(<App />);
    const fallback = getPageRoutes().find((route) => route.props.path === "*")!.props.element!;
    expect(fallback.type).toBe(Navigate);
    expect(fallback.props).toEqual({ to: "/home" });
  });
});

describe("App authenticated route configuration", () => {
  beforeEach(() => {
    authState = true;
  });

  it.each([
    ["home", Home],
    ["browse", Browse],
    ["search", Search],
    ["post", Post],
    ["ask", Ask],
  ])("wires /%s to its authenticated page component", async (path, component) => {
    await ui.render(<App />);
    const matches = getPageRoutes().filter((route) => route.props.path === path);
    expect(matches).toHaveLength(1);
    expect(matches[0]!.props.element?.type).toBe(component);
    expect(getLayoutRoute().props.element?.type).toBe(MainLayout);
  });

  it("uses Home as the authenticated index page", async () => {
    await ui.render(<App />);
    expect(getPageRoutes().find((route) => route.props.index)?.props.element?.type).toBe(Home);
  });

  it("declares the current logout redirect to the root", async () => {
    await ui.render(<App />);
    const logout = getPageRoutes().find((route) => route.props.path === "logout")!.props.element!;
    expect(logout.type).toBe(Navigate);
    expect(logout.props).toEqual({ to: "/" });
  });

  it("omits guest authentication screens and redirects unmatched paths to /home", async () => {
    await ui.render(<App />);
    const pages = getPageRoutes();
    expect(pages.some((route) => ["login", "register"].includes(route.props.path ?? ""))).toBe(
      false,
    );
    const fallback = pages.find((route) => route.props.path === "*")!.props.element!;
    expect(fallback.type).toBe(Navigate);
    expect(fallback.props).toEqual({ to: "/home" });
  });
});
