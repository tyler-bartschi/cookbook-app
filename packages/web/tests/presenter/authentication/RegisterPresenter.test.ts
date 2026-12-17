import { jest } from "@jest/globals";
import { instance, mock, reset, verify } from "@typestrong/ts-mockito";
import type { RegisterView } from "../../../src/presenter/authentication/RegisterPresenter";

class PresenterStub<V> {
  protected view: V;
  constructor(view: V) {
    this.view = view;
  }
}
jest.unstable_mockModule("../../../src/presenter/abstract/Presenter", () => ({
  Presenter: PresenterStub,
}));
const { RegisterPresenter } =
  await import("../../../src/presenter/authentication/RegisterPresenter");
const view = mock<RegisterView>();
beforeEach(() => reset(view));

describe("RegisterPresenter.submitButtonStatus", () => {
  it.each([
    ["", "", "", true],
    ["alice", "", "", true],
    ["", "alice@example.com", "", true],
    ["", "", "secret", true],
    ["alice", "alice@example.com", "", true],
    ["alice", "", "secret", true],
    ["", "alice@example.com", "secret", true],
    ["alice", "alice@example.com", "secret", false],
    ["0", "0", "0", false],
    ["é", "é@example.com", "🔑", false],
  ])("checks username=%j, email=%j, password=%j", (username, email, password, disabled) => {
    const presenter = new RegisterPresenter(instance(view));
    expect(presenter.submitButtonStatus(username, email, password)).toBe(disabled);
    verify(view.setIsLoading(true)).never();
    verify(view.setUsernameError("")).never();
    verify(view.setEmailError("")).never();
    verify(view.setPasswordError("")).never();
  });

  it("does not retain a previously enabled state when a field is cleared", () => {
    const presenter = new RegisterPresenter(instance(view));
    expect(presenter.submitButtonStatus("alice", "alice@example.com", "secret")).toBe(false);
    expect(presenter.submitButtonStatus("alice", "", "secret")).toBe(true);
  });

  it.each([" ", "\t\n", "\u00a0"])(
    "disables submission for a whitespace-only username %j",
    (username) => {
      expect(
        new RegisterPresenter(instance(view)).submitButtonStatus(
          username,
          "alice@example.com",
          "secret",
        ),
      ).toBe(true);
    },
  );

  it.each([" ", "\t\n", "\u00a0"])(
    "disables submission for a whitespace-only email %j",
    (email) => {
      expect(
        new RegisterPresenter(instance(view)).submitButtonStatus("alice", email, "secret"),
      ).toBe(true);
    },
  );

  it("preserves a nonempty password made of spaces", () => {
    expect(
      new RegisterPresenter(instance(view)).submitButtonStatus("alice", "alice@example.com", "   "),
    ).toBe(false);
  });
});
