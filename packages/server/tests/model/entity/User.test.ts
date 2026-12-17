import { jest } from "@jest/globals";
import type { UserRow } from "../../../src/dao/interfaces/rows/UserRow.js";

const idKey = jest.fn().mockReturnValue("user-key");
const usernameKey = jest.fn().mockReturnValue("username-key");
const emailKey = jest.fn().mockReturnValue("email-key");
jest.unstable_mockModule("../../../src/utils/UserUtils.js", () => ({
  createUserIdPK: idKey,
  createUsernamePK: usernameKey,
  createUserEmailPK: emailKey,
}));
const { User } = await import("../../../src/model/entity/User.js");
const created = new Date("2026-01-01T00:00:00.000Z");
const updated = new Date("2026-01-02T00:00:00.000Z");
const makeUser = () =>
  new User("id", "Alice", "a@example.com", "hashed-secret", "image-url", created, updated);
const row: UserRow = {
  pk: "USERID#id",
  type: "user",
  username: "Alice",
  email: "a@example.com",
  hashed_password: "hashed-secret",
  profile_picture_url: "image-url",
  created_at: created.toISOString(),
  updated_at: updated.toISOString(),
};

beforeEach(() => jest.clearAllMocks());

describe("User", () => {
  it("exposes constructor values", () => {
    expect(makeUser()).toMatchObject({
      userId: "id",
      username: "Alice",
      email: "a@example.com",
      hashedPassword: "hashed-secret",
      profilePictureUrl: "image-url",
      createdAt: created,
      updatedAt: updated,
    });
  });

  it("supports changing all mutable profile fields", () => {
    const user = makeUser();
    user.username = "Bob";
    user.email = "b@example.com";
    user.hashedPassword = "new-hash";
    user.profilePictureUrl = "";
    user.updatedAt = created;
    expect(user).toMatchObject({
      username: "Bob",
      email: "b@example.com",
      hashedPassword: "new-hash",
      profilePictureUrl: "",
      updatedAt: created,
    });
  });

  it("serializes the full database row with the generated key", () => {
    expect(makeUser().toUserRow()).toEqual({ ...row, pk: "user-key" });
    expect(idKey).toHaveBeenCalledWith("id");
  });

  it("serializes username and email lookup rows", () => {
    const user = makeUser();
    expect(user.toUsernameRow()).toEqual({
      pk: "username-key",
      type: "username_lookup",
      user_id: "id",
      created_at: created.toISOString(),
    });
    expect(user.toEmailRow()).toEqual({
      pk: "email-key",
      type: "email_lookup",
      user_id: "id",
      created_at: created.toISOString(),
    });
    expect(usernameKey).toHaveBeenCalledWith("Alice");
    expect(emailKey).toHaveBeenCalledWith("a@example.com");
  });

  it("omits password hashes and internal update timestamps from client DTOs", () => {
    expect(makeUser().toUserDto()).toEqual({
      userId: "id",
      username: "Alice",
      email: "a@example.com",
      profilePictureUrl: "image-url",
      createdAt: created.toISOString(),
    });
  });

  it("exposes only public profile fields to other users", () => {
    expect(makeUser().toPublicUserDto()).toEqual({
      username: "Alice",
      profilePictureUrl: "image-url",
    });
  });

  it("parses stored timestamps and trims the user ID", () => {
    expect(User.toUser({ ...row, pk: "USERID# id " })).toMatchObject({
      userId: "id",
      username: row.username,
      email: row.email,
      hashedPassword: row.hashed_password,
      profilePictureUrl: row.profile_picture_url,
      createdAt: created,
      updatedAt: updated,
    });
  });

  it.each(["", "USERID", "USERID#", "USERID#   "])("rejects a key without a user ID: %j", (pk) => {
    expect(() => User.toUser({ ...row, pk })).toThrow("No userId found");
  });
});
