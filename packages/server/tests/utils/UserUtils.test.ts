import { createUserIdPK, createUsernamePK, createUserEmailPK } from "../../src/utils/UserUtils.js";

describe("user partition keys", () => {
  it.each(["abc", "", " MixedCase ", "id#suffix"])("preserves user ID %j", (id) => {
    expect(createUserIdPK(id)).toBe(`USERID#${id}`);
  });

  describe.each([
    ["username", createUsernamePK, "USERNAME"],
    ["email", createUserEmailPK, "EMAIL"],
  ] as const)("%s lookup keys", (_name, createKey, prefix) => {
    it.each([
      [" MixedCase@Example.COM ", "mixedcase@example.com"],
      ["already-normalized", "already-normalized"],
      ["\t Alice \n", "alice"],
      ["  ", ""],
      ["", ""],
      ["two words", "two words"],
    ])("normalizes %j", (input, normalized) => {
      expect(createKey(input)).toBe(`${prefix}#${normalized}`);
    });
  });
});
