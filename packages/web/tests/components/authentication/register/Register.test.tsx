import { jest } from "@jest/globals";
import { act, type ComponentProps } from "react";
import type { RegisterView } from "../../../../src/presenter/authentication/RegisterPresenter";
import type Layout from "../../../../src/components/authentication/AuthenticationFormLayout";
import type Fields from "../../../../src/components/authentication/AuthenticationFields";
import { changeInput, createRenderer } from "../../../helpers/render";
import { mockRouterLinks } from "../../../helpers/componentMocks";

let layout: ComponentProps<typeof Layout>;
let fields: ComponentProps<typeof Fields>;
let view: RegisterView;
const status = jest.fn<(username: string, email: string, password: string) => boolean>();
const constructor = jest.fn(function (listener: RegisterView) {
  view = listener;
  return { submitButtonStatus: status };
});
const error = jest.fn(({ id, errorSource }: { id: string; errorSource: string }) =>
  errorSource ? <span id={id}>{errorSource}</span> : null,
);
jest.unstable_mockModule("../../../../src/presenter/authentication/RegisterPresenter", () => ({
  RegisterPresenter: constructor,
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
    return <div>Email/password fields</div>;
  },
}));
jest.unstable_mockModule("../../../../src/components/authentication/FieldError", () => ({
  default: error,
}));
mockRouterLinks();
const { default: Register } =
  await import("../../../../src/components/authentication/register/Register");
const ui = createRenderer();
beforeEach(() => {
  jest.clearAllMocks();
  status.mockReset().mockReturnValue(true);
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

describe("Register component", () => {
  it("starts with empty credentials, no errors, no loading and remember unchecked", async () => {
    await ui.render(<Register />);
    expect(layout.headingText).toBe("Register for cookbook");
    expect(layout.submitButtonLabel).toBe("Register");
    expect(layout.loadingText).toBe("Registering...");
    expect(layout.isLoading).toBe(false);
    expect(layout.rememberMe).toBe(false);
    expect(fields.usernameOrEmailError).toBe("");
    expect(fields.passwordError).toBe("");
    expect(layout.submitButtonDisabled()).toBe(true);
    expect(status).toHaveBeenCalledWith("", "", "");
  });

  it("configures the username field, email fields and login link", async () => {
    await ui.render(<Register />);
    const input = ui.container.querySelector<HTMLInputElement>("#usernameInput")!;
    expect(input.type).toBe("text");
    expect(input.name).toBe("username");
    expect(input.autocomplete).toBe("username");
    expect(ui.container.querySelector('label[for="usernameInput"]')?.textContent).toBe("Username");
    expect(fields.usernameOrEmailLabel).toBe("Email");
    expect(fields.usernameOrEmailPlaceholder).toBe("Email");
    expect(fields.usernameOrEmailAutoCompleteType).toBe("email");
    expect(ui.container.querySelector('a[href="/login"]')?.textContent).toBe("Login");
  });

  it.each([true, false])("uses the presenter's disabled status %s", async (disabled) => {
    await ui.render(<Register />);
    status.mockReturnValue(disabled);
    expect(layout.submitButtonDisabled()).toBe(disabled);
  });

  it("passes the edited username, email and password to the presenter", async () => {
    await ui.render(<Register />);
    await changeInput(ui.container.querySelector<HTMLInputElement>("#usernameInput")!, "Alice");
    await act(async () => {
      fields.setUsernameOrEmail("alice@example.com");
      fields.setPassword("secret");
    });
    layout.submitButtonDisabled();
    expect(status).toHaveBeenLastCalledWith("Alice", "alice@example.com", "secret");
    await changeInput(ui.container.querySelector<HTMLInputElement>("#usernameInput")!, "");
    layout.submitButtonDisabled();
    expect(status).toHaveBeenLastCalledWith("", "alice@example.com", "secret");
    expect(constructor).toHaveBeenCalledTimes(1);
  });

  it("updates and clears remembered checkbox state", async () => {
    await ui.render(<Register />);
    await act(async () => layout.setRememberMe(true));
    expect(layout.rememberMe).toBe(true);
    await act(async () => layout.setRememberMe(false));
    expect(layout.rememberMe).toBe(false);
  });

  it("forwards field errors and associates the username error with its input", async () => {
    await ui.render(<Register />);
    await act(async () => {
      view.setUsernameError("Taken");
      view.setEmailError("Invalid email");
      view.setPasswordError("Weak password");
    });
    expect(fields.usernameOrEmailError).toBe("Invalid email");
    expect(fields.passwordError).toBe("Weak password");
    const input = ui.container.querySelector("#usernameInput")!;
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe("usernameError");
    expect(ui.container.querySelector("#usernameError")?.textContent).toBe("Taken");
    await act(async () => {
      view.setUsernameError("");
      view.setEmailError("");
      view.setPasswordError("");
    });
    expect(input.getAttribute("aria-invalid")).toBe("false");
    expect(input.getAttribute("aria-describedby")).toBeNull();
    expect(ui.container.querySelector("#usernameError")).toBeNull();
    expect(fields.usernameOrEmailError).toBe("");
    expect(fields.passwordError).toBe("");
  });

  it("lets the presenter update loading state", async () => {
    await ui.render(<Register />);
    await act(async () => view.setIsLoading(true));
    expect(layout.isLoading).toBe(true);
    await act(async () => view.setIsLoading(false));
    expect(layout.isLoading).toBe(false);
  });

  it("prevents navigation and resets loading after the simulated submission", async () => {
    await ui.render(<Register />);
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
