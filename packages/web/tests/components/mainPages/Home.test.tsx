import Home from "../../../src/components/mainPages/Home";
import { createRenderer } from "../../helpers/render";

const ui = createRenderer();

describe("Home", () => {
  it("renders its current page placeholder", async () => {
    await ui.render(<Home />);
    expect(ui.container.textContent).toBe("Home Page placeholder");
  });
});
