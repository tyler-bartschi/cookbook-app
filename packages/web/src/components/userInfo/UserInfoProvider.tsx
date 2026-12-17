import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AuthToken, User, UserInfo, UserInfoActions } from "./UserInfo";
import { UserInfoActionsContext, UserInfoContext } from "./UserInfoContext";
import { server } from "../../net/ServerFacade";

const CURRENT_LONG_TERM_AUTH_KEY: string = "cookbook.long-term-auth-token.key";

interface Props {
  children: React.ReactNode;
}

const UserInfoProvider: React.FC<Props> = ({ children }) => {
  const saveToLocalStorage = (longTermAuthToken: AuthToken | null): void => {
    if (longTermAuthToken === null) {
      clearLocalStorage();
      return;
    }
    localStorage.setItem(CURRENT_LONG_TERM_AUTH_KEY, longTermAuthToken.authToken);
  };

  const clearLocalStorage = (): void => {
    localStorage.removeItem(CURRENT_LONG_TERM_AUTH_KEY);
  };

  const retrieveFromLocalStorage = async (): Promise<UserInfo> => {
    const longTermAuthToken: string | null = localStorage.getItem(CURRENT_LONG_TERM_AUTH_KEY);

    if (longTermAuthToken === null) {
      return {
        user: null,
        authToken: null,
      };
    }

    return await server.getSession(longTermAuthToken);
  };

  const [userInfo, setUserInfo] = useState<UserInfo>({ user: null, authToken: null });
  const sessionRevCount = useRef<number>(0);

  useEffect(() => {
    let cancelled = false;

    const getSession = async () => {
      const restoreRevision: number = sessionRevCount.current;

      const info: UserInfo = await retrieveFromLocalStorage();

      if (!cancelled && sessionRevCount.current === restoreRevision) {
        setUserInfo(info);
      }
    };

    void getSession();

    return () => {
      cancelled = true;
    };
  }, []);

  /* eslint-disable react-hooks/exhaustive-deps */
  const updateUserInfo = useCallback(
    (
      user: User | null,
      shortTermAuthToken: AuthToken | null,
      longTermAuthToken: AuthToken | null = null,
      remember: boolean = false,
    ) => {
      sessionRevCount.current++;

      setUserInfo(() => {
        return {
          user: user,
          authToken: shortTermAuthToken,
        };
      });

      clearLocalStorage();

      if (remember) {
        saveToLocalStorage(longTermAuthToken);
      }
    },
    [],
  );

  const clearUserInfo = useCallback(() => {
    sessionRevCount.current++;

    setUserInfo(() => {
      return {
        user: null,
        authToken: null,
      };
    });

    clearLocalStorage();
  }, []);

  const userInfoActions: UserInfoActions = useMemo(
    () => ({
      updateUserInfo,
      clearUserInfo,
    }),
    [updateUserInfo, clearUserInfo],
  );

  return (
    <UserInfoContext.Provider value={userInfo}>
      <UserInfoActionsContext.Provider value={userInfoActions}>
        {children}
      </UserInfoActionsContext.Provider>
    </UserInfoContext.Provider>
  );
};

export default UserInfoProvider;
