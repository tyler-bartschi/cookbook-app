import { jest } from "@jest/globals";
import { act, type ComponentProps } from "react";
import type { LoginView } from "../../../../src/presenter/authentication/LoginPresenter";
import type Layout from "../../../../src/components/authentication/AuthenticationFormLayout";
import type Fields from "../../../../src/components/authentication/AuthenticationFields";
import { createRenderer } from "../../../helpers/render";
import { mockRouterLinks } from "../../../helpers/componentMocks";

let layout: ComponentProps<typeof Layout>;
let fields: ComponentProps<typeof Fields>;
let view: LoginView;
const status = jest.fn<(identifier: string, password: string) => boolean>();
const constructor = jest.fn(function (listener: LoginView) {
  view = listener;
  return { submitButtonStatus: status };
});
jest.unstable_mockModule("../../../../src/presenter/authentication/LoginPresenter", () => ({
  LoginPresenter: constructor,
}));
jest.unstable_mockModule(
  "../../../../src/components/authentication/AuthenticationFormLayout",
  () => ({
    default: (props: ComponentProps<typeof Layout>) => {
      layout = props;
      return (
        <>
          {props.inputFieldFactory()}
          {props.switchAuthenticationMethodFactory()}
        </>
      );
    },
  }),
);
jest.unstable_mockModule("../../../../src/components/authentication/AuthenticationFields", () => ({
  default: (props: ComponentProps<typeof Fields>) => {
    fields = props;
    return <div>Fields</div>;
  },
}));
mockRouterLinks();
const { default: Login } = await import("../../../../src/components/authentication/login/Login");
const ui = createRenderer();
beforeEach(() => {
  jest.clearAllMocks();
  status.mockReset().mockReturnValue(true);
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

describe("Login component", () => {
  it("starts with empty credentials, no errors, no loading and remember unchecked", async () => {
    await ui.render(<Login />);
    expect(layout.headingText).toBe("Login to cookbook");
    expect(layout.submitButtonLabel).toBe("Login");
    expect(layout.loadingText).toBe("Logging in...");
    expect(layout.isLoading).toBe(false);
    expect(layout.rememberMe).toBe(false);
    expect(fields.usernameOrEmailError).toBe("");
    expect(fields.passwordError).toBe("");
    expect(layout.submitButtonDisabled()).toBe(true);
    expect(status).toHaveBeenCalledWith("", "");
  });

  it("configures username-or-email fields and links to registration", async () => {
    await ui.render(<Login />);
    expect(fields.usernameOrEmailLabel).toBe("Username or email");
    expect(fields.usernameOrEmailPlaceholder).toBe("Username or email");
    expect(fields.usernameOrEmailAutoCompleteType).toBe("username");
    expect(ui.container.querySelector('a[href="/register"]')?.textContent).toBe("Register");
  });

  it.each([true, false])("uses the presenter's disabled status %s", async (disabled) => {
    await ui.render(<Login />);
    status.mockReturnValue(disabled);
    expect(layout.submitButtonDisabled()).toBe(disabled);
  });

  it("passes edited and cleared credentials to the presenter", async () => {
    await ui.render(<Login />);
    await act(async () => {
      fields.setUsernameOrEmail("alice@example.com");
      fields.setPassword("secret");
    });
    layout.submitButtonDisabled();
    expect(status).toHaveBeenLastCalledWith("alice@example.com", "secret");
    await act(async () => fields.setPassword(""));
    layout.submitButtonDisabled();
    expect(status).toHaveBeenLastCalledWith("alice@example.com", "");
    expect(constructor).toHaveBeenCalledTimes(1);
  });

  it("updates and clears the remembered checkbox state", async () => {
    await ui.render(<Login />);
    await act(async () => layout.setRememberMe(true));
    expect(layout.rememberMe).toBe(true);
    await act(async () => layout.setRememberMe(false));
    expect(layout.rememberMe).toBe(false);
  });

  it("forwards presenter errors and clears them on the next view update", async () => {
    await ui.render(<Login />);
    await act(async () => {
      view.setUsernameOrEmailError("Unknown user");
      view.setPasswordError("Wrong password");
    });
    expect(fields.usernameOrEmailError).toBe("Unknown user");
    expect(fields.passwordError).toBe("Wrong password");
    await act(async () => {
      view.setUsernameOrEmailError("");
      view.setPasswordError("");
    });
    expect(fields.usernameOrEmailError).toBe("");
    expect(fields.passwordError).toBe("");
  });

  it("lets the presenter update the loading state", async () => {
    await ui.render(<Login />);
    await act(async () => view.setIsLoading(true));
    expect(layout.isLoading).toBe(true);
    await act(async () => view.setIsLoading(false));
    expect(layout.isLoading).toBe(false);
  });

  it("prevents navigation and resets loading after the simulated submission", async () => {
    await ui.render(<Login />);
    const event = { preventDefault: jest.fn() } as unknown as Parameters<typeof layout.submit>[0];
    let submission: ReturnType<typeof layout.submit>;
    await act(async () => {
      submission = layout.submit(event);
    });
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
    expect(layout.isLoading).toBe(true);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(999);
    });
    expect(layout.isLoading).toBe(true);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1);
      await submission;
    });
    expect(layout.isLoading).toBe(false);
  });
});
