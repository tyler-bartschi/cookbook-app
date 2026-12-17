import FieldError from "../../../src/components/authentication/FieldError";
import { createRenderer } from "../../helpers/render";

const ui = createRenderer();

describe("FieldError", () => {
  it("renders nothing for an empty error", async () => {
    await ui.render(<FieldError id="field-error" errorSource="" />);
    expect(ui.container.childElementCount).toBe(0);
  });

  it("renders the supplied message and ID", async () => {
    await ui.render(<FieldError id="password-error" errorSource="Password is required" />);
    const message = ui.container.querySelector("#password-error")!;
    expect(message.textContent).toBe("Password is required");
    expect(message.classList.contains("field-error")).toBe(true);
  });

  it("renders server-provided markup as text", async () => {
    const message = '<img src=x onerror="alert(1)">';
    await ui.render(<FieldError id="error" errorSource={message} />);
    expect(ui.container.textContent).toBe(message);
    expect(ui.container.querySelector("img")).toBeNull();
  });

  it("updates and removes a previously displayed error", async () => {
    await ui.render(<FieldError id="error" errorSource="Old error" />);
    await ui.render(<FieldError id="error" errorSource="New error" />);
    expect(ui.container.textContent).toBe("New error");
    await ui.render(<FieldError id="error" errorSource="" />);
    expect(ui.container.textContent).toBe("");
  });
});
