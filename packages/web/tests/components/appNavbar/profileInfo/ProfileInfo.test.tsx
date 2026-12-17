import { jest } from "@jest/globals";
import { act } from "react";
import { click, createRenderer } from "../../../helpers/render";
import { mockIcons, mockRouterLinks } from "../../../helpers/componentMocks";

mockIcons();
mockRouterLinks();
const { default: ProfileInfo } =
  await import("../../../../src/components/appNavbar/profileInfo/ProfileInfo");
const ui = createRenderer();
afterEach(() => jest.restoreAllMocks());
const toggle = () => ui.container.querySelector<HTMLElement>('[aria-label="Toggle profile menu"]')!;
const panel = () => ui.container.querySelector(".profile-panel")!;
async function mouseDown(target: EventTarget) {
  await act(async () => target.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })));
}

describe("ProfileInfo guest menu", () => {
  it("starts closed with login and register links and a placeholder image", async () => {
    await ui.render(<ProfileInfo />);
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    expect(panel().classList.contains("profile-panel--open")).toBe(false);
    expect(ui.container.querySelectorAll('a[href="/login"]')).toHaveLength(2);
    expect(panel().querySelector('a[href="/register"]')?.textContent).toBe("Register");
    const image = toggle().querySelector("img")!;
    expect(image.getAttribute("src")).toBe("/profile_image_placeholder.png");
    expect(image.alt).toBeTruthy();
  });

  it("opens and closes on successive toggle clicks", async () => {
    await ui.render(<ProfileInfo />);
    await click(toggle());
    expect(toggle().getAttribute("aria-expanded")).toBe("true");
    expect(panel().classList.contains("profile-panel--open")).toBe(true);
    expect(toggle().querySelector("svg")?.classList.contains("profile-info-chevron--open")).toBe(
      true,
    );
    await click(toggle());
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    expect(panel().classList.contains("profile-panel--open")).toBe(false);
    expect(toggle().querySelector("svg")?.classList.contains("profile-info-chevron--open")).toBe(
      false,
    );
  });

  it("allows clicking a nested image to toggle the panel", async () => {
    await ui.render(<ProfileInfo />);
    await click(toggle().querySelector("img")!);
    expect(toggle().getAttribute("aria-expanded")).toBe("true");
  });

  it("closes on a mouse down outside the panel and toggle", async () => {
    await ui.render(<ProfileInfo />);
    await click(toggle());
    await mouseDown(document.body);
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    expect(panel().classList.contains("profile-panel--open")).toBe(false);
  });

  it.each(["panel", "toggle", "toggle image", "panel link"])(
    "stays open on mouse down inside the %s",
    async (where) => {
      await ui.render(<ProfileInfo />);
      await click(toggle());
      const target =
        where === "panel"
          ? panel()
          : where === "toggle"
            ? toggle()
            : where === "toggle image"
              ? toggle().querySelector("img")!
              : panel().querySelector("a")!;
      await mouseDown(target);
      expect(toggle().getAttribute("aria-expanded")).toBe("true");
    },
  );

  it.each(["/login", "/register"])("closes when selecting the %s panel link", async (path) => {
    await ui.render(<ProfileInfo />);
    await click(toggle());
    await click(panel().querySelector(`a[href="${path}"]`)!);
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
  });

  it("ignores a mouse event whose target is not a DOM node", async () => {
    const add = jest.spyOn(document, "addEventListener");
    await ui.render(<ProfileInfo />);
    await click(toggle());
    const handler = add.mock.calls.filter(([type]) => type === "mousedown").at(-1)![1] as (
      event: MouseEvent,
    ) => void;
    await act(async () => handler({ target: window } as unknown as MouseEvent));
    expect(toggle().getAttribute("aria-expanded")).toBe("true");
  });

  it("removes each outside-click listener, including the last listener on unmount", async () => {
    const add = jest.spyOn(document, "addEventListener");
    const remove = jest.spyOn(document, "removeEventListener");
    await ui.render(<ProfileInfo />);
    await click(toggle());
    await click(toggle());
    await ui.unmount();
    const listeners = add.mock.calls.filter(([type]) => type === "mousedown");
    expect(listeners.length).toBeGreaterThan(0);
    for (const [, handler] of listeners) {
      expect(remove).toHaveBeenCalledWith("mousedown", handler);
    }
  });

  it("makes the menu toggle keyboard focusable", async () => {
    await ui.render(<ProfileInfo />);
    // A clickable menu control needs to be reachable without a mouse.
    expect(toggle().tabIndex).toBeGreaterThanOrEqual(0);
  });
});
