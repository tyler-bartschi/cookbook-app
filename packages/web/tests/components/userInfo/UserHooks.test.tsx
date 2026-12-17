import { jest } from "@jest/globals";
import { createContext, useEffect } from "react";
import type { UserInfo, UserInfoActions } from "../../../src/components/userInfo/UserInfo";
import { createRenderer } from "../../helpers/render";

const defaultInfo = {} as UserInfo;
const defaultActions = { updateUserInfo: jest.fn(), clearUserInfo: jest.fn() };
const infoContext = createContext<UserInfo>(defaultInfo);
const actionsContext = createContext<UserInfoActions>(defaultActions);
jest.unstable_mockModule("../../../src/components/userInfo/UserInfoContext", () => ({
  UserInfoContext: infoContext,
  UserInfoActionsContext: actionsContext,
}));
const { useUserInfo, useUserInfoActions } =
  await import("../../../src/components/userInfo/UserHooks");
const ui = createRenderer();
let observedInfo: UserInfo;
let observedActions: UserInfoActions;
function Consumer() {
  const info = useUserInfo();
  const actions = useUserInfoActions();
  useEffect(() => {
    observedInfo = info;
    observedActions = actions;
  }, [info, actions]);
  return null;
}
beforeEach(() => jest.clearAllMocks());

describe("UserHooks", () => {
  it("reads supplied signed-out state and default actions without invoking them", async () => {
    const signedOut = { user: null, authToken: null };
    await ui.render(
      <infoContext.Provider value={signedOut}>
        <Consumer />
      </infoContext.Provider>,
    );
    expect(observedInfo).toBe(signedOut);
    expect(observedActions.updateUserInfo).toBe(defaultActions.updateUserInfo);
    expect(observedActions.clearUserInfo).toBe(defaultActions.clearUserInfo);
    expect(defaultActions.updateUserInfo).not.toHaveBeenCalled();
    expect(defaultActions.clearUserInfo).not.toHaveBeenCalled();
  });

  it("throws an explanatory error when the user info provider is missing", async () => {
    // The empty default mirrors UserInfoContext's current missing-provider sentinel.
    await expect(ui.render(<Consumer />)).rejects.toThrow(/provider/i);
  });

  it("returns provider values and the original action callbacks", async () => {
    const info: UserInfo = {
      user: null,
      authToken: { authToken: "token", type: "short", userId: "user" },
    };
    const actions = { updateUserInfo: jest.fn(), clearUserInfo: jest.fn() };
    await ui.render(
      <infoContext.Provider value={info}>
        <actionsContext.Provider value={actions}>
          <Consumer />
        </actionsContext.Provider>
      </infoContext.Provider>,
    );
    expect(observedInfo).toBe(info);
    observedActions.updateUserInfo(null, null, null, false);
    observedActions.clearUserInfo();
    expect(actions.updateUserInfo).toHaveBeenCalledWith(null, null, null, false);
    expect(actions.clearUserInfo).toHaveBeenCalledTimes(1);
  });

  it("reads the latest context value after a provider update", async () => {
    const first: UserInfo = { user: null, authToken: null };
    const next: UserInfo = {
      user: null,
      authToken: { authToken: "new", userId: "user", type: "short" },
    };
    await ui.render(
      <infoContext.Provider value={first}>
        <Consumer />
      </infoContext.Provider>,
    );
    expect(observedInfo).toBe(first);
    await ui.render(
      <infoContext.Provider value={next}>
        <Consumer />
      </infoContext.Provider>,
    );
    expect(observedInfo).toBe(next);
  });
});
