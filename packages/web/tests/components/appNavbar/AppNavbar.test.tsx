import { jest } from "@jest/globals";
import { createRenderer } from "../../helpers/render";
import { mockRouterLinks } from "../../helpers/componentMocks";

mockRouterLinks();
const profile = jest.fn(() => <div data-testid="profile">Profile controls</div>);
jest.unstable_mockModule("../../../src/components/appNavbar/profileInfo/ProfileInfo", () => ({
  default: profile,
}));
const { default: AppNavbar } = await import("../../../src/components/appNavbar/AppNavbar");
const ui = createRenderer();
beforeEach(() => jest.clearAllMocks());

describe("AppNavbar", () => {
  it("links the app title to the root", async () => {
    await ui.render(<AppNavbar />);
    expect(ui.container.querySelector('a[href="/"]')?.textContent).toBe("cookbook");
  });

  it("shows the five current page labels in order", async () => {
    await ui.render(<AppNavbar />);
    expect(
      Array.from(
        ui.container.querySelectorAll(".app-pages-wrapper > div"),
        (element) => element.textContent,
      ),
    ).toEqual(["Home", "Browse", "Search", "Post", "Ask"]);
  });

  it("renders the profile component in its profile area", async () => {
    await ui.render(<AppNavbar />);
    expect(profile).toHaveBeenCalledTimes(1);
    expect(
      ui.container.querySelector('.profile-box-wrapper [data-testid="profile"]'),
    ).not.toBeNull();
  });
});
