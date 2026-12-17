import Ask from "../../../src/components/mainPages/Ask";
import { createRenderer } from "../../helpers/render";

const ui = createRenderer();

describe("Ask", () => {
  it("renders its current page placeholder", async () => {
    await ui.render(<Ask />);
    expect(ui.container.textContent).toBe("Ask page");
  });
});
