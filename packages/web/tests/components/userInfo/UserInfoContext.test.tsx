import { useContext, useEffect } from "react";
import {
  UserInfoActionsContext,
  UserInfoContext,
} from "../../../src/components/userInfo/UserInfoContext";
import type { UserInfo, UserInfoActions } from "../../../src/components/userInfo/UserInfo";
import { createRenderer } from "../../helpers/render";

const ui = createRenderer();
let info: UserInfo;
let actions: UserInfoActions;
function Consumer() {
  const currentInfo = useContext(UserInfoContext);
  const currentActions = useContext(UserInfoActionsContext);
  useEffect(() => {
    info = currentInfo!;
    actions = currentActions;
  }, [currentInfo, currentActions]);
  return null;
}

describe("UserInfoContext", () => {
  it("creates separate contexts for state and actions", () => {
    expect(UserInfoContext).not.toBe(UserInfoActionsContext);
  });

  it("provides safe callable action defaults outside a provider", async () => {
    await ui.render(<Consumer />);
    expect(() => actions.updateUserInfo(null, null, null, false)).not.toThrow();
    expect(() => actions.clearUserInfo()).not.toThrow();
  });

  it("allows a provider to supply explicit signed-out state", async () => {
    const value = { user: null, authToken: null };
    await ui.render(
      <UserInfoContext.Provider value={value}>
        <Consumer />
      </UserInfoContext.Provider>,
    );
    expect(info).toBe(value);
  });
});
