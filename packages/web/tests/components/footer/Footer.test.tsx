import { createRenderer } from "../../helpers/render";
import { mockRouterLinks } from "../../helpers/componentMocks";

mockRouterLinks();
const { default: Footer } = await import("../../../src/components/footer/Footer");
const ui = createRenderer();

describe("Footer", () => {
  it("renders useful links and the current privacy-policy placeholder destination", async () => {
    await ui.render(<Footer />);
    expect(ui.container.textContent).toContain("Useful Links");
    expect(ui.container.querySelector('a[href="/"]')?.textContent).toBe("Privacy Policy");
  });

  it("opens the project GitHub link in a protected new tab", async () => {
    await ui.render(<Footer />);
    const link = Array.from(ui.container.querySelectorAll("a")).find(
      (element) => element.textContent === "GitHub",
    )!;
    expect(link.getAttribute("href")).toBe("https://github.com/tyler-bartschi/cookbook-app");
    expect(link.target).toBe("_blank");
    expect(link.relList.contains("noopener")).toBe(true);
    expect(link.relList.contains("noreferrer")).toBe(true);
  });
});
