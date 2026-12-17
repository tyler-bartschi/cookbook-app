import { jest } from "@jest/globals";
import type { ComponentProps } from "react";
import { changeInput, createRenderer } from "../../helpers/render";

const fieldError = jest.fn(({ id, errorSource }: { id: string; errorSource: string }) =>
  errorSource ? <span id={id}>{errorSource}</span> : null,
);
jest.unstable_mockModule("../../../src/components/authentication/FieldError", () => ({
  default: fieldError,
}));
const { default: AuthenticationFields } =
  await import("../../../src/components/authentication/AuthenticationFields");
const ui = createRenderer();
let props: ComponentProps<typeof AuthenticationFields>;
beforeEach(() => {
  jest.clearAllMocks();
  props = {
    setUsernameOrEmail: jest.fn(),
    setPassword: jest.fn(),
    usernameOrEmailError: "",
    passwordError: "",
    usernameOrEmailLabel: "Username or email",
    usernameOrEmailPlaceholder: "Enter your username or email",
    usernameOrEmailAutoCompleteType: "username",
  };
});

describe("AuthenticationFields", () => {
  it("labels both fields and supplies password, autocomplete and placeholder metadata", async () => {
    await ui.render(<AuthenticationFields {...props} />);
    const identifier = ui.container.querySelector<HTMLInputElement>("#usernameOrEmailInput")!;
    const password = ui.container.querySelector<HTMLInputElement>("#passwordInput")!;
    expect(ui.container.querySelector('label[for="usernameOrEmailInput"]')?.textContent).toBe(
      "Username or email",
    );
    expect(identifier.name).toBe("Username or email");
    expect(identifier.placeholder).toBe(props.usernameOrEmailPlaceholder);
    expect(identifier.autocomplete).toBe("username");
    expect(identifier.type).toBe("text");
    expect(ui.container.querySelector('label[for="passwordInput"]')?.textContent).toBe("Password");
    expect(password.type).toBe("password");
    expect(password.name).toBe("password");
    expect(password.autocomplete).toBe("current-password");
    expect(password.placeholder).toBe("Password");
  });

  it("supports email-specific labels and autocomplete", async () => {
    await ui.render(
      <AuthenticationFields
        {...props}
        usernameOrEmailLabel="Email"
        usernameOrEmailPlaceholder="Email"
        usernameOrEmailAutoCompleteType="email"
      />,
    );
    const input = ui.container.querySelector<HTMLInputElement>("#usernameOrEmailInput")!;
    expect(input.name).toBe("Email");
    expect(input.placeholder).toBe("Email");
    expect(input.autocomplete).toBe("email");
  });

  it.each(["alice", "alice@example.com", "", "é & <tag>"])(
    "forwards identifier edits unchanged: %j",
    async (value) => {
      await ui.render(<AuthenticationFields {...props} />);
      const input = ui.container.querySelector<HTMLInputElement>("#usernameOrEmailInput")!;
      if (value === "") await changeInput(input, "before");
      await changeInput(input, value);
      expect(props.setUsernameOrEmail).toHaveBeenLastCalledWith(value);
      expect(props.setPassword).not.toHaveBeenCalled();
    },
  );

  it.each(["secret", "", " 🔑 "])("forwards password edits unchanged: %j", async (value) => {
    await ui.render(<AuthenticationFields {...props} />);
    const input = ui.container.querySelector<HTMLInputElement>("#passwordInput")!;
    if (value === "") await changeInput(input, "before");
    await changeInput(input, value);
    expect(props.setPassword).toHaveBeenLastCalledWith(value);
    expect(props.setUsernameOrEmail).not.toHaveBeenCalled();
  });

  it.each([
    ["", ""],
    ["Unknown user", ""],
    ["", "Bad password"],
    ["Unknown user", "Bad password"],
  ])(
    "connects only invalid fields to their errors: %j / %j",
    async (identifierError, passwordError) => {
      await ui.render(
        <AuthenticationFields
          {...props}
          usernameOrEmailError={identifierError}
          passwordError={passwordError}
        />,
      );
      for (const [inputId, errorId, message] of [
        ["usernameOrEmailInput", "usernameOrEmailError", identifierError],
        ["passwordInput", "passwordError", passwordError],
      ]) {
        const input = ui.container.querySelector(`#${inputId}`)!;
        expect(input.getAttribute("aria-invalid")).toBe(String(Boolean(message)));
        expect(input.getAttribute("aria-describedby")).toBe(message ? errorId : null);
        expect(
          fieldError.mock.calls.some(
            ([received]) => received.id === errorId && received.errorSource === message,
          ),
        ).toBe(true);
      }
    },
  );

  it("removes stale error associations after errors are cleared", async () => {
    await ui.render(<AuthenticationFields {...props} passwordError="Invalid" />);
    await ui.render(<AuthenticationFields {...props} />);
    expect(
      ui.container.querySelector("#passwordInput")?.getAttribute("aria-describedby"),
    ).toBeNull();
    expect(ui.container.querySelector("#passwordInput")?.getAttribute("aria-invalid")).toBe(
      "false",
    );
  });
});
