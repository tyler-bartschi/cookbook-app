import Browse from "../../../src/components/mainPages/Browse";
import { createRenderer } from "../../helpers/render";

const ui = createRenderer();

describe("Browse", () => {
  it("renders its current page placeholder", async () => {
    await ui.render(<Browse />);
    expect(ui.container.textContent).toBe("Browse");
  });
});
