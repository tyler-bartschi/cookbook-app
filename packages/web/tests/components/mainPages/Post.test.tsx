import Post from "../../../src/components/mainPages/Post";
import { createRenderer } from "../../helpers/render";

const ui = createRenderer();

describe("Post", () => {
  it("renders its current page placeholder", async () => {
    await ui.render(<Post />);
    expect(ui.container.textContent).toBe("Post Page");
  });
});
