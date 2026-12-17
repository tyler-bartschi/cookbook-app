import { jest } from "@jest/globals";
import { act, createContext, useContext, useEffect } from "react";
import type {
  AuthToken,
  User,
  UserInfo,
  UserInfoActions,
} from "../../../src/components/userInfo/UserInfo";
import { createRenderer } from "../../helpers/render";

const infoContext = createContext<UserInfo>({ user: null, authToken: null });
const actionsContext = createContext<UserInfoActions>({} as UserInfoActions);
const getSession = jest.fn<(token: string) => Promise<UserInfo>>();
jest.unstable_mockModule("../../../src/components/userInfo/UserInfoContext", () => ({
  UserInfoContext: infoContext,
  UserInfoActionsContext: actionsContext,
}));
jest.unstable_mockModule("../../../src/net/ServerFacade", () => ({ server: { getSession } }));
const { default: UserInfoProvider } =
  await import("../../../src/components/userInfo/UserInfoProvider");
const ui = createRenderer();
const key = "cookbook.long-term-auth-token.key";
const user: User = {
  userId: "alice",
  username: "Alice",
  email: "alice@example.com",
  profilePictureUrl: "",
  createdAt: "2026-12-01",
};
const short: AuthToken = { authToken: "short", type: "short", userId: "alice" };
const long: AuthToken = { authToken: "long", type: "long", userId: "alice" };
let info: UserInfo;
let actions: UserInfoActions;
let stored: Map<string, string>;

function Consumer() {
  const currentInfo = useContext(infoContext);
  const currentActions = useContext(actionsContext);
  useEffect(() => {
    info = currentInfo;
    actions = currentActions;
  }, [currentInfo, currentActions]);
  return <div>{currentInfo.user?.username ?? "Signed out"}</div>;
}

beforeEach(() => {
  stored = new Map();
  getSession.mockReset().mockResolvedValue({ user: null, authToken: null });
  jest.spyOn(Storage.prototype, "getItem").mockImplementation((name) => stored.get(name) ?? null);
  jest.spyOn(Storage.prototype, "setItem").mockImplementation((name, value) => {
    stored.set(name, value);
  });
  jest.spyOn(Storage.prototype, "removeItem").mockImplementation((name) => {
    stored.delete(name);
  });
});
afterEach(() => jest.restoreAllMocks());

async function mount() {
  await ui.render(
    <UserInfoProvider>
      <Consumer />
    </UserInfoProvider>,
  );
}
function pendingRestore() {
  let resolve!: (value: UserInfo) => void;
  const promise = new Promise<UserInfo>((done) => {
    resolve = done;
  });
  stored.set(key, "old-long");
  getSession.mockReturnValue(promise);
  return resolve;
}

describe("UserInfoProvider session restoration", () => {
  it("starts signed out without requesting a session when no token is saved", async () => {
    await mount();
    expect(info).toEqual({ user: null, authToken: null });
    expect(ui.container.textContent).toBe("Signed out");
    expect(localStorage.getItem).toHaveBeenCalledWith(key);
    expect(getSession).not.toHaveBeenCalled();
  });

  it("restores the saved user's session and short-term token", async () => {
    stored.set(key, "saved-long");
    getSession.mockResolvedValue({ user, authToken: short });
    await mount();
    expect(getSession).toHaveBeenCalledWith("saved-long");
    expect(info).toEqual({ user, authToken: short });
    expect(ui.container.textContent).toBe("Alice");
    expect(localStorage.setItem).not.toHaveBeenCalled();
  });

  it("stays signed out if the saved session is no longer valid", async () => {
    stored.set(key, "expired");
    await mount();
    expect(getSession).toHaveBeenCalledWith("expired");
    expect(info).toEqual({ user: null, authToken: null });
  });

  it("remains signed out while restoration is pending and updates when it completes", async () => {
    const finish = pendingRestore();
    await mount();
    expect(info).toEqual({ user: null, authToken: null });
    expect(getSession).toHaveBeenCalledTimes(1);
    await act(async () => finish({ user, authToken: short }));
    expect(info).toEqual({ user, authToken: short });
  });

  it("does not restore an old session after the user explicitly logs out", async () => {
    const finish = pendingRestore();
    await mount();
    await act(async () => actions.clearUserInfo());
    await act(async () => finish({ user, authToken: short }));
    expect(info).toEqual({ user: null, authToken: null });
    expect(stored.has(key)).toBe(false);
  });

  it("does not overwrite a newer login with an earlier session restore", async () => {
    const finish = pendingRestore();
    await mount();
    const newUser = { ...user, userId: "bob", username: "Bob" };
    const newShort = { ...short, userId: "bob", authToken: "new-short" };
    await act(async () => actions.updateUserInfo(newUser, newShort, null, false));
    await act(async () => finish({ user, authToken: short }));
    expect(info).toEqual({ user: newUser, authToken: newShort });
  });
});

describe("UserInfoProvider updates and persistence", () => {
  it("defaults omitted JavaScript persistence arguments to no saved login", async () => {
    await mount();
    const update = actions.updateUserInfo as (user: User, short: AuthToken) => void;
    await act(async () => update(user, short));
    expect(info).toEqual({ user, authToken: short });
    expect(localStorage.setItem).not.toHaveBeenCalled();
  });

  it("defaults an undefined long-term token to null when remembering a login", async () => {
    stored.set(key, "old-long");
    await mount();
    const update = actions.updateUserInfo as (
      user: User,
      short: AuthToken,
      long: AuthToken | undefined,
      remember: boolean,
    ) => void;
    await act(async () => update(user, short, undefined, true));
    expect(info).toEqual({ user, authToken: short });
    expect(stored.has(key)).toBe(false);
  });

  it("updates user and short-term token without persisting when remember is false", async () => {
    await mount();
    await act(async () => actions.updateUserInfo(user, short, long, false));
    expect(info.user).toBe(user);
    expect(info.authToken).toBe(short);
    expect(localStorage.setItem).not.toHaveBeenCalled();
  });

  it("saves only the long-term token when remember is true", async () => {
    await mount();
    await act(async () => actions.updateUserInfo(user, short, long, true));
    expect(info).toEqual({ user, authToken: short });
    expect(localStorage.setItem).toHaveBeenCalledTimes(1);
    expect(localStorage.setItem).toHaveBeenCalledWith(key, "long");
    expect(stored.get(key)).toBe("long");
  });

  it("replaces an older saved token when remembering a new login", async () => {
    stored.set(key, "old-long");
    await mount();
    await act(async () => actions.updateUserInfo(user, short, long, true));
    expect(stored.get(key)).toBe("long");
  });

  it("removes a saved token when remembering with a null long-term token", async () => {
    stored.set(key, "old-long");
    await mount();
    await act(async () => actions.updateUserInfo(user, short, null, true));
    expect(localStorage.removeItem).toHaveBeenCalledWith(key);
    expect(stored.has(key)).toBe(false);
    expect(info).toEqual({ user, authToken: short });
  });

  it("removes a previously saved token when remember is unchecked", async () => {
    // Confirmed behavior: declining persistence must also clear an earlier saved login.
    stored.set(key, "previous-user-token");
    await mount();
    await act(async () => actions.updateUserInfo(user, short, long, false));
    expect(stored.has(key)).toBe(false);
  });

  it("supports explicitly clearing the user and token via an update", async () => {
    await mount();
    await act(async () => actions.updateUserInfo(user, short, long, true));
    await act(async () => actions.updateUserInfo(null, null, null, true));
    expect(info).toEqual({ user: null, authToken: null });
    expect(stored.has(key)).toBe(false);
  });

  it("clears both context fields and only the application's saved token", async () => {
    stored.set("unrelated.preference", "keep");
    await mount();
    await act(async () => actions.updateUserInfo(user, short, long, true));
    await act(async () => actions.clearUserInfo());
    expect(info).toEqual({ user: null, authToken: null });
    expect(stored.get("unrelated.preference")).toBe("keep");
    expect(stored.has(key)).toBe(false);
  });

  it("allows repeated clearing without recreating a session", async () => {
    await mount();
    await act(async () => {
      actions.clearUserInfo();
      actions.clearUserInfo();
    });
    expect(info).toEqual({ user: null, authToken: null });
    expect(getSession).not.toHaveBeenCalled();
  });

  it("preserves stable action callbacks through state changes", async () => {
    await mount();
    const initialActions = actions;
    await act(async () => actions.updateUserInfo(user, short, null, false));
    expect(actions).toBe(initialActions);
    await act(async () => actions.clearUserInfo());
    expect(actions).toBe(initialActions);
  });
});
