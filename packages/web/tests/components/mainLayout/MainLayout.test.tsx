import { jest } from "@jest/globals";
import { createRenderer } from "../../helpers/render";

const navbar = jest.fn(() => <nav>Navbar</nav>);
const footer = jest.fn(() => <footer>Footer</footer>);
const outlet = jest.fn(() => <article>Routed content</article>);
jest.unstable_mockModule("../../../src/components/appNavbar/AppNavbar", () => ({
  default: navbar,
}));
jest.unstable_mockModule("../../../src/components/footer/Footer", () => ({ default: footer }));
jest.unstable_mockModule("react-router-dom", () => ({ Outlet: outlet }));
const { default: MainLayout } = await import("../../../src/components/mainLayout/MainLayout");
const ui = createRenderer();
beforeEach(() => jest.clearAllMocks());

describe("MainLayout", () => {
  it("places routed content between the navbar and footer", async () => {
    await ui.render(<MainLayout />);
    expect(Array.from(ui.container.children, (element) => element.textContent)).toEqual([
      "Navbar",
      "Routed content",
      "Footer",
    ]);
    expect(ui.container.querySelector(".main-content > article")?.textContent).toBe(
      "Routed content",
    );
    expect(navbar).toHaveBeenCalledTimes(1);
    expect(footer).toHaveBeenCalledTimes(1);
    expect(outlet).toHaveBeenCalledTimes(1);
  });
});
