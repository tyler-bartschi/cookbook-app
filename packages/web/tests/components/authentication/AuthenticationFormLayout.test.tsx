import { jest } from "@jest/globals";
import type { ComponentProps } from "react";
import { click, createRenderer } from "../../helpers/render";
import { mockIcons } from "../../helpers/componentMocks";

mockIcons();
const { default: AuthenticationFormLayout } =
  await import("../../../src/components/authentication/AuthenticationFormLayout");
const ui = createRenderer();
let props: ComponentProps<typeof AuthenticationFormLayout>;
beforeEach(() => {
  props = {
    headingText: "Login to cookbook",
    submitButtonLabel: "Login",
    inputFieldFactory: jest.fn(() => <input aria-label="identifier" />),
    switchAuthenticationMethodFactory: jest.fn(() => <a href="/register">Register</a>),
    rememberMe: false,
    setRememberMe: jest.fn(),
    submitButtonDisabled: jest.fn(() => false),
    isLoading: false,
    loadingText: "Logging in...",
    submit: jest.fn<ComponentProps<typeof AuthenticationFormLayout>["submit"]>((event) =>
      event.preventDefault(),
    ),
  };
});

describe("AuthenticationFormLayout", () => {
  it("renders the supplied heading, field factory, switch factory and submit label", async () => {
    await ui.render(<AuthenticationFormLayout {...props} />);
    expect(ui.container.querySelector("h1")?.textContent).toBe(props.headingText);
    expect(ui.container.querySelector('[aria-label="identifier"]')).not.toBeNull();
    expect(ui.container.querySelector('a[href="/register"]')?.textContent).toBe("Register");
    expect(props.inputFieldFactory).toHaveBeenCalledTimes(1);
    expect(props.switchAuthenticationMethodFactory).toHaveBeenCalledTimes(1);
    expect(ui.container.querySelector("button")?.textContent).toBe("Login");
    expect(ui.container.querySelector("button")?.type).toBe("submit");
  });

  it.each([
    [false, false],
    [false, true],
    [true, false],
    [true, true],
  ])("disables submission for loading=%s and invalid=%s", async (isLoading, invalid) => {
    await ui.render(
      <AuthenticationFormLayout
        {...props}
        isLoading={isLoading}
        submitButtonDisabled={() => invalid}
      />,
    );
    const button = ui.container.querySelector("button")!;
    expect(button.disabled).toBe(isLoading || invalid);
    expect(button.getAttribute("aria-busy")).toBe(String(isLoading));
    expect(button.querySelector("svg") !== null).toBe(isLoading);
    if (isLoading) expect(button.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });

  it.each([false, true])(
    "forwards the toggled checkbox value when initially checked=%s",
    async (rememberMe) => {
      await ui.render(<AuthenticationFormLayout {...props} rememberMe={rememberMe} />);
      const checkbox = ui.container.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
      expect(checkbox.checked).toBe(rememberMe);
      await click(checkbox);
      expect(props.setRememberMe).toHaveBeenCalledWith(!rememberMe);
    },
  );

  it("delegates form submission with the original cancelable event", async () => {
    await ui.render(<AuthenticationFormLayout {...props} />);
    const event = new Event("submit", { bubbles: true, cancelable: true });
    ui.container.querySelector("form")!.dispatchEvent(event);
    expect(props.submit).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it("does not submit when the disabled button is clicked", async () => {
    await ui.render(<AuthenticationFormLayout {...props} submitButtonDisabled={() => true} />);
    await click(ui.container.querySelector("button")!);
    expect(props.submit).not.toHaveBeenCalled();
  });

  it("provides an alt attribute for the authentication icon", async () => {
    await ui.render(<AuthenticationFormLayout {...props} />);
    // Both a descriptive alt and an empty decorative alt are valid.
    expect(ui.container.querySelector("img")?.getAttribute("alt")).not.toBeNull();
  });

  it("restores the normal label and removes the spinner when loading finishes", async () => {
    await ui.render(<AuthenticationFormLayout {...props} isLoading />);
    expect(ui.container.querySelector("button")?.textContent).toBe("Logging in...");
    await ui.render(<AuthenticationFormLayout {...props} />);
    expect(ui.container.querySelector("button")?.textContent).toBe("Login");
    expect(ui.container.querySelector("svg")).toBeNull();
  });

  it("uses a registration loading message for a registration form", async () => {
    // The shared layout must not announce a login while registering.
    await ui.render(
      <AuthenticationFormLayout
        {...props}
        headingText="Register for cookbook"
        submitButtonLabel="Register"
        loadingText="Registering..."
        isLoading
      />,
    );
    expect(ui.container.querySelector("button")?.textContent).toBe("Registering...");
  });
});
