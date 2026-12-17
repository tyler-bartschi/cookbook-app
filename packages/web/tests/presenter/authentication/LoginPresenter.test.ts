import { jest } from "@jest/globals";
import { instance, mock, reset, verify } from "@typestrong/ts-mockito";
import type { LoginView } from "../../../src/presenter/authentication/LoginPresenter";

class PresenterStub<V> {
  protected view: V;
  constructor(view: V) {
    this.view = view;
  }
}
jest.unstable_mockModule("../../../src/presenter/abstract/Presenter", () => ({
  Presenter: PresenterStub,
}));
const { LoginPresenter } = await import("../../../src/presenter/authentication/LoginPresenter");
const view = mock<LoginView>();

beforeEach(() => reset(view));

describe("LoginPresenter.submitButtonStatus", () => {
  it.each([
    ["", "", true],
    ["alice", "", true],
    ["", "password", true],
    ["alice", "password", false],
    ["alice@example.com", "password", false],
    ["0", "0", false],
    ["é", "🔑", false],
  ])("checks identifier=%j, password=%j (disabled=%s)", (identifier, password, disabled) => {
    const presenter = new LoginPresenter(instance(view));
    expect(presenter.submitButtonStatus(identifier, password)).toBe(disabled);
    verify(view.setIsLoading(true)).never();
    verify(view.setUsernameOrEmailError("")).never();
    verify(view.setPasswordError("")).never();
  });

  it("recalculates after fields are filled and cleared", () => {
    const presenter = new LoginPresenter(instance(view));
    expect(presenter.submitButtonStatus("alice", "")).toBe(true);
    expect(presenter.submitButtonStatus("alice", "secret")).toBe(false);
    expect(presenter.submitButtonStatus("", "secret")).toBe(true);
  });

  it.each([" ", "\t\n", "\u00a0"])(
    "disables submission for a whitespace-only identifier %j",
    (identifier) => {
      expect(new LoginPresenter(instance(view)).submitButtonStatus(identifier, "secret")).toBe(
        true,
      );
    },
  );

  it("preserves a nonempty password made of spaces", () => {
    expect(new LoginPresenter(instance(view)).submitButtonStatus("alice", "   ")).toBe(false);
  });
});
