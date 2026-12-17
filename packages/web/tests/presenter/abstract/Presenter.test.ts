import { Presenter } from "../../../src/presenter/abstract/Presenter";

interface TestView {
  display: (message: string) => void;
}

// Expose the protected contract through a concrete presenter, without inspecting private state.
class TestPresenter extends Presenter<TestView> {
  public constructor(view: TestView) {
    super(view);
  }
  public getView() {
    return this.view;
  }
}

describe("Presenter", () => {
  it("retains the exact view supplied by its caller", () => {
    const view: TestView = { display: () => {} };
    expect(new TestPresenter(view).getView()).toBe(view);
  });

  it("keeps different presenter views independent", () => {
    const first = { display: () => {} };
    const second = { display: () => {} };
    expect(new TestPresenter(first).getView()).not.toBe(new TestPresenter(second).getView());
  });
});
