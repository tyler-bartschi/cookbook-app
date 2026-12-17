import Search from "../../../src/components/mainPages/Search";
import { createRenderer } from "../../helpers/render";

const ui = createRenderer();

describe("Search", () => {
  it("renders its current page placeholder", async () => {
    await ui.render(<Search />);
    expect(ui.container.textContent).toBe("Search page");
  });
});
