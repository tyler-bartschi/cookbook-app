/* Each service dependency is controlled locally, including entity DTO conversion. */
import { jest } from "@jest/globals";
import type { User } from "../../src/model/entity/User.js";
import type { UserDao } from "../../src/dao/interfaces/UserDao.js";
import type { ImageStorage } from "../../src/storage/interfaces/ImageStorage.js";
import type { RegisterRequest } from "@cookbook/shared";
import { UserLookupType } from "../../src/types/UserLookupType.js";
const auth = {
  isAuthTokenValid: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
  createShortTermAuthToken: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
  createLongTermAuthToken: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
  revokeAuthToken: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
  revokeAllLongTermAuthTokens: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
};
const dao = {
  getUserById: jest.fn<UserDao["getUserById"]>(),
  getUserByUsername: jest.fn<UserDao["getUserByUsername"]>(),
  getUserByEmail: jest.fn<UserDao["getUserByEmail"]>(),
  createUser: jest.fn<UserDao["createUser"]>(),
  updateUser: jest.fn<UserDao["updateUser"]>(),
  updateUsername: jest.fn<UserDao["updateUsername"]>(),
  updateEmail: jest.fn<UserDao["updateEmail"]>(),
};
const storage = {
  uploadProfilePicture: jest.fn<ImageStorage["uploadProfilePicture"]>(),
  deleteProfilePicture: jest.fn<ImageStorage["deleteProfilePicture"]>(),
};
const compare = jest.fn<(...args: unknown[]) => Promise<boolean>>();
const hashPassword = jest.fn<(...args: unknown[]) => Promise<string>>();
const imageDigest = jest.fn().mockReturnValue("image-hash");
const imageUpdate = jest.fn().mockReturnValue({ digest: imageDigest });
const hashImage = jest.fn().mockReturnValue({ update: imageUpdate });
const uuid = jest.fn().mockReturnValue("new-user-id");
const dto = {
  userId: "user-id",
  username: "Alice",
  email: "alice@example.com",
  profilePictureUrl: "old-image",
  createdAt: "2026-01-01T00:00:00.000Z",
};
const shortToken = { authToken: "short", userId: "user-id", type: "short" };
const longToken = { authToken: "long", userId: "user-id", type: "long" };
const publicDto = { username: "Alice", profilePictureUrl: "old-image" };
const userConstructor = jest.fn(
  function (userId, username, email, hashedPassword, profilePictureUrl, createdAt, updatedAt) {
    return {
      userId,
      username,
      email,
      hashedPassword,
      profilePictureUrl,
      createdAt,
      updatedAt,
      toUserDto: jest.fn().mockReturnValue(dto),
    };
  },
);
jest.unstable_mockModule("../../src/service/AuthService.js", () => ({
  AuthService: jest.fn(function () {
    return auth;
  }),
}));
jest.unstable_mockModule("../../src/model/entity/User.js", () => ({ User: userConstructor }));
jest.unstable_mockModule("bcryptjs", () => ({ default: { compare, hash: hashPassword } }));
jest.unstable_mockModule("uuid", () => ({ v4: uuid }));
jest.unstable_mockModule("node:crypto", () => ({ createHash: hashImage }));
const { UserService } = await import("../../src/service/UserService.js");
const now = Date.parse("2026-06-01T00:00:00.000Z");
const request: RegisterRequest = {
  username: "Alice",
  email: "alice@example.com",
  password: "password123",
  rememberMe: false,
};
const picture = { imageBytesAsBase64String: "aGVsbG8=", imageFileExtension: "png" };
let user: User;
let service: InstanceType<typeof UserService>;
beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers().setSystemTime(now);
  Object.values(dao).forEach((method) => method.mockReset());
  Object.values(auth).forEach((method) => method.mockReset().mockResolvedValue(undefined));
  Object.values(storage).forEach((method) => method.mockReset());
  compare.mockReset().mockResolvedValue(true);
  hashPassword.mockReset().mockResolvedValue("new-password-hash");
  user = {
    userId: "user-id",
    username: "Alice",
    email: "alice@example.com",
    hashedPassword: "old-password-hash",
    profilePictureUrl: "old-image",
    createdAt: new Date(now - 1000),
    updatedAt: new Date(now - 1000),
    toUserDto: jest.fn().mockReturnValue(dto),
    toPublicUserDto: jest.fn().mockReturnValue(publicDto),
  } as unknown as User;
  dao.getUserById.mockResolvedValue(user);
  dao.getUserByEmail.mockResolvedValue(null);
  dao.getUserByUsername.mockResolvedValue(null);
  dao.createUser.mockResolvedValue(undefined);
  dao.updateUser.mockResolvedValue(undefined);
  dao.updateUsername.mockResolvedValue(undefined);
  dao.updateEmail.mockResolvedValue(undefined);
  auth.isAuthTokenValid.mockResolvedValue({ valid: true, reason: "ok", userId: "user-id" });
  auth.createShortTermAuthToken.mockResolvedValue(shortToken);
  auth.createLongTermAuthToken.mockResolvedValue(longToken);
  storage.uploadProfilePicture.mockResolvedValue("new-image");
  storage.deleteProfilePicture.mockResolvedValue(undefined);
  service = new UserService(
    {
      getUserDao: () => dao,
      getAuthDao: () => {
        throw new Error("AuthService must be mocked");
      },
    },
    { getImageStorage: () => storage },
  );
});
afterEach(() => jest.useRealTimers());

describe("UserService registration", () => {
  it.each([false, true])(
    "registers with rememberMe=%s and hashes the password",
    async (rememberMe) => {
      expect(await service.registerUser({ ...request, rememberMe })).toEqual({
        user: dto,
        shortTermAuth: shortToken,
        ...(rememberMe ? { longTermAuth: longToken } : {}),
      });
      expect(dao.getUserByUsername).toHaveBeenCalledWith("Alice");
      expect(dao.getUserByEmail).toHaveBeenCalledWith("alice@example.com");
      expect(hashPassword).toHaveBeenCalledWith("password123", 10);
      expect(userConstructor).toHaveBeenCalledWith(
        "new-user-id",
        "Alice",
        "alice@example.com",
        "new-password-hash",
        "",
        new Date(now),
        new Date(now),
      );
      expect(dao.createUser).toHaveBeenCalledWith(
        expect.objectContaining({ userId: "new-user-id", hashedPassword: "new-password-hash" }),
      );
      expect(auth.createShortTermAuthToken).toHaveBeenCalledWith("new-user-id");
      expect(auth.createLongTermAuthToken).toHaveBeenCalledTimes(rememberMe ? 1 : 0);
      expect(storage.uploadProfilePicture).not.toHaveBeenCalled();
    },
  );

  it.each(["username", "email"])(
    "rejects a duplicate %s before hashing or persisting",
    async (field) => {
      (field === "username" ? dao.getUserByUsername : dao.getUserByEmail).mockResolvedValue(user);
      await expect(service.registerUser(request)).rejects.toMatchObject({ httpCode: 409 });
      expect(hashPassword).not.toHaveBeenCalled();
      expect(dao.createUser).not.toHaveBeenCalled();
      expect(auth.createShortTermAuthToken).not.toHaveBeenCalled();
    },
  );

  it("uploads an optional profile image under the generated user ID", async () => {
    await service.registerUser({ ...request, ...picture });
    expect(hashImage).toHaveBeenCalledWith("sha256");
    expect(imageUpdate).toHaveBeenCalledWith(picture.imageBytesAsBase64String);
    expect(imageDigest).toHaveBeenCalledWith("hex");
    expect(storage.uploadProfilePicture).toHaveBeenCalledWith(
      "new-user-id",
      "image-hash",
      picture.imageBytesAsBase64String,
      "png",
    );
    expect(userConstructor).toHaveBeenCalledWith(
      "new-user-id",
      "Alice",
      "alice@example.com",
      "new-password-hash",
      "new-image",
      new Date(now),
      new Date(now),
    );
  });

  it.each([new Error("upload failed"), "upload failed"])(
    "continues registration without an image after upload failure %p",
    async (error) => {
      storage.uploadProfilePicture.mockRejectedValue(error);
      await expect(service.registerUser({ ...request, ...picture })).resolves.toMatchObject({
        user: dto,
      });
      expect(dao.createUser).toHaveBeenCalledWith(
        expect.objectContaining({ profilePictureUrl: "" }),
      );
    },
  );

  it.each(["username lookup", "email lookup", "hash", "create", "short token", "long token"])(
    "propagates registration failure at %s",
    async (boundary) => {
      const error = new Error("registration failed");
      if (boundary === "username lookup") dao.getUserByUsername.mockRejectedValue(error);
      if (boundary === "email lookup") dao.getUserByEmail.mockRejectedValue(error);
      if (boundary === "hash") hashPassword.mockRejectedValue(error);
      if (boundary === "create") dao.createUser.mockRejectedValue(error);
      if (boundary === "short token") auth.createShortTermAuthToken.mockRejectedValue(error);
      if (boundary === "long token") auth.createLongTermAuthToken.mockRejectedValue(error);
      await expect(service.registerUser({ ...request, rememberMe: true })).rejects.toBe(error);
      if (["username lookup", "email lookup", "hash", "create"].includes(boundary))
        expect(auth.createShortTermAuthToken).not.toHaveBeenCalled();
    },
  );
});

describe("UserService login", () => {
  it.each([false, true])("logs in by email with rememberMe=%s", async (rememberMe) => {
    dao.getUserByEmail.mockResolvedValue(user);
    expect(
      await service.loginUser({ email: "alice@example.com", password: "password", rememberMe }),
    ).toEqual({
      user: dto,
      shortTermAuth: shortToken,
      ...(rememberMe ? { longTermAuth: longToken } : {}),
    });
    expect(dao.getUserByEmail).toHaveBeenCalledWith("alice@example.com");
    expect(dao.getUserByUsername).not.toHaveBeenCalled();
    expect(compare).toHaveBeenCalledWith("password", "old-password-hash");
    expect(auth.createShortTermAuthToken).toHaveBeenCalledWith("user-id");
    expect(auth.createLongTermAuthToken).toHaveBeenCalledTimes(rememberMe ? 1 : 0);
  });

  it("logs in by username", async () => {
    dao.getUserByUsername.mockResolvedValue(user);
    await service.loginUser({ username: "Alice", password: "password", rememberMe: false });
    expect(dao.getUserByUsername).toHaveBeenCalledWith("Alice");
    expect(dao.getUserByEmail).not.toHaveBeenCalled();
  });

  it("rejects an unknown account without comparing passwords", async () => {
    await expect(
      service.loginUser({ email: "missing@example.com", password: "password", rememberMe: false }),
    ).rejects.toMatchObject({ httpCode: 401 });
    expect(compare).not.toHaveBeenCalled();
    expect(auth.createShortTermAuthToken).not.toHaveBeenCalled();
  });

  it("rejects an incorrect password without issuing tokens", async () => {
    dao.getUserByUsername.mockResolvedValue(user);
    compare.mockResolvedValue(false);
    await expect(
      service.loginUser({ username: "Alice", password: "wrong", rememberMe: false }),
    ).rejects.toMatchObject({ httpCode: 401, message: "Unauthorized: wrong password" });
    expect(auth.createShortTermAuthToken).not.toHaveBeenCalled();
    expect(auth.createLongTermAuthToken).not.toHaveBeenCalled();
  });

  it.each(["lookup", "compare", "short token", "long token"])(
    "propagates login failure at %s",
    async (boundary) => {
      const error = new Error("login failed");
      dao.getUserByUsername.mockResolvedValue(user);
      if (boundary === "lookup") dao.getUserByUsername.mockRejectedValue(error);
      if (boundary === "compare") compare.mockRejectedValue(error);
      if (boundary === "short token") auth.createShortTermAuthToken.mockRejectedValue(error);
      if (boundary === "long token") auth.createLongTermAuthToken.mockRejectedValue(error);
      await expect(
        service.loginUser({ username: "Alice", password: "password", rememberMe: true }),
      ).rejects.toBe(error);
    },
  );
});

describe("UserService authenticated access", () => {
  it("validates a long-term session and issues a short-term token", async () => {
    expect(await service.validateSession("long-token")).toEqual({
      userDto: dto,
      shortTermToken: shortToken,
    });
    expect(auth.isAuthTokenValid).toHaveBeenCalledWith("long-token", "long");
    expect(auth.createShortTermAuthToken).toHaveBeenCalledWith("user-id");
  });

  it("returns the current user after validating short-term auth", async () => {
    expect(await service.getUser("short-token")).toBe(dto);
    expect(auth.isAuthTokenValid).toHaveBeenCalledWith("short-token", "short");
    expect(dao.getUserById).toHaveBeenCalledWith("user-id");
  });

  it("rejects invalid auth before retrieving a user", async () => {
    auth.isAuthTokenValid.mockResolvedValue({ valid: false, reason: "expired" });
    await expect(service.getUser("token")).rejects.toMatchObject({
      httpCode: 401,
      message: "Unauthorized: expired",
    });
    expect(dao.getUserById).not.toHaveBeenCalled();
  });

  it.each([undefined, ""])("reports a valid auth result without a user ID %j", async (userId) => {
    auth.isAuthTokenValid.mockResolvedValue({ valid: true, userId });
    await expect(service.getUser("token")).rejects.toMatchObject({
      httpCode: 500,
      message: "Internal error: No userId associated with auth token",
    });
    expect(dao.getUserById).not.toHaveBeenCalled();
  });

  it("reports a token referencing a deleted user", async () => {
    dao.getUserById.mockResolvedValue(null);
    await expect(service.validateSession("token")).rejects.toMatchObject({
      httpCode: 500,
      message: "Failed to find user associated with userId",
    });
    expect(auth.createShortTermAuthToken).not.toHaveBeenCalled();
  });

  it.each(["auth", "user", "token"])("propagates a session failure at %s", async (boundary) => {
    const error = new Error("session failed");
    if (boundary === "auth") auth.isAuthTokenValid.mockRejectedValue(error);
    if (boundary === "user") dao.getUserById.mockRejectedValue(error);
    if (boundary === "token") auth.createShortTermAuthToken.mockRejectedValue(error);
    await expect(service.validateSession("token")).rejects.toBe(error);
  });
});

describe("UserService logout", () => {
  it.each([false, true])(
    "revokes short-term auth and optionally all long-term auth (%s)",
    async (invalidateLongTermAuth) => {
      await service.logoutUser("token", { invalidateLongTermAuth });
      expect(auth.isAuthTokenValid).toHaveBeenCalledWith("token", "short");
      expect(auth.revokeAuthToken).toHaveBeenCalledWith("token", "short");
      if (invalidateLongTermAuth)
        expect(auth.revokeAllLongTermAuthTokens).toHaveBeenCalledWith("user-id");
      else expect(auth.revokeAllLongTermAuthTokens).not.toHaveBeenCalled();
    },
  );

  it("does not revoke anything when validation fails", async () => {
    auth.isAuthTokenValid.mockResolvedValue({ valid: false, reason: "revoked" });
    await expect(
      service.logoutUser("token", { invalidateLongTermAuth: true }),
    ).rejects.toMatchObject({ httpCode: 401 });
    expect(auth.revokeAuthToken).not.toHaveBeenCalled();
    expect(auth.revokeAllLongTermAuthTokens).not.toHaveBeenCalled();
  });

  it.each(["short", "long"])("propagates %s revocation errors", async (type) => {
    const error = new Error("revocation failed");
    (type === "short" ? auth.revokeAuthToken : auth.revokeAllLongTermAuthTokens).mockRejectedValue(
      error,
    );
    await expect(service.logoutUser("token", { invalidateLongTermAuth: true })).rejects.toBe(error);
  });
});

describe("UserService password changes", () => {
  const passwordRequest = { password: "old-password", newPassword: "new-password" };
  it("saves a newly hashed password, invalidates existing sessions, and returns fresh short-term auth", async () => {
    expect(await service.updatePassword("token", passwordRequest)).toEqual({
      shortTermAuth: shortToken,
    });
    expect(compare).toHaveBeenCalledWith("old-password", "old-password-hash");
    expect(hashPassword).toHaveBeenCalledWith("new-password", 10);
    expect(dao.updateUser).toHaveBeenCalledWith(user);
    expect(user).toMatchObject({ hashedPassword: "new-password-hash", updatedAt: new Date(now) });
    expect(auth.revokeAuthToken).toHaveBeenCalledWith("token", "short");
    expect(auth.revokeAllLongTermAuthTokens).toHaveBeenCalledWith("user-id");
    expect(auth.createShortTermAuthToken).toHaveBeenCalledWith("user-id");
  });

  it("rejects a wrong current password before writing or revoking", async () => {
    compare.mockResolvedValue(false);
    await expect(service.updatePassword("token", passwordRequest)).rejects.toMatchObject({
      httpCode: 401,
    });
    expect(hashPassword).not.toHaveBeenCalled();
    expect(dao.updateUser).not.toHaveBeenCalled();
    expect(auth.revokeAuthToken).not.toHaveBeenCalled();
  });

  it("does not revoke sessions when saving the password fails", async () => {
    const error = new Error("save failed");
    dao.updateUser.mockRejectedValue(error);
    await expect(service.updatePassword("token", passwordRequest)).rejects.toBe(error);
    expect(auth.revokeAuthToken).not.toHaveBeenCalled();
    expect(auth.createShortTermAuthToken).not.toHaveBeenCalled();
  });
});

describe("UserService public profiles", () => {
  it.each([UserLookupType.USERNAME, UserLookupType.USERID])(
    "retrieves a public DTO by %s",
    async (type) => {
      dao.getUserByUsername.mockResolvedValue(user);
      expect(await service.getPublicUser(type, "lookup")).toBe(publicDto);
      expect(
        type === UserLookupType.USERID ? dao.getUserById : dao.getUserByUsername,
      ).toHaveBeenCalledWith("lookup");
      expect(auth.isAuthTokenValid).not.toHaveBeenCalled();
      expect(user.toUserDto).not.toHaveBeenCalled();
    },
  );

  it.each([UserLookupType.USERNAME, UserLookupType.USERID])(
    "returns 404 for a missing %s",
    async (type) => {
      dao.getUserById.mockResolvedValue(null);
      await expect(service.getPublicUser(type, "missing")).rejects.toMatchObject({ httpCode: 404 });
    },
  );
});

describe.each(["username", "email"] as const)("UserService %s changes", (field) => {
  const next = field === "username" ? "Bob" : "bob@example.com";
  const lookup = field === "username" ? dao.getUserByUsername : dao.getUserByEmail;
  const save = field === "username" ? dao.updateUsername : dao.updateEmail;
  const updateField = (newField = next) =>
    field === "username"
      ? service.updateUsername("token", { password: "password", newUsername: newField })
      : service.updateEmail("token", { password: "password", newEmail: newField });

  it("saves the changed value with the old lookup key and current timestamp", async () => {
    const oldValue = user[field];
    expect(await updateField()).toBe(dto);
    expect(compare).toHaveBeenCalledWith("password", "old-password-hash");
    expect(lookup).toHaveBeenCalledWith(next);
    expect(save).toHaveBeenCalledWith(user, oldValue);
    expect(user[field]).toBe(next);
    expect(user.updatedAt).toEqual(new Date(now));
  });

  it("rejects the exact current value with 400", async () => {
    lookup.mockResolvedValue(user);
    await expect(updateField(user[field])).rejects.toMatchObject({ httpCode: 400 });
    expect(save).not.toHaveBeenCalled();
  });

  it("rejects case and whitespace variants of the current value with 400", async () => {
    lookup.mockResolvedValue(user);
    await expect(updateField(` ${user[field].toUpperCase()} `)).rejects.toMatchObject({
      httpCode: 400,
    });
    expect(save).not.toHaveBeenCalled();
  });

  it("returns 409 when another user owns the exact requested value", async () => {
    lookup.mockResolvedValue({ ...user, userId: "other-user", [field]: next } as User);
    await expect(updateField()).rejects.toMatchObject({ httpCode: 409 });
    expect(save).not.toHaveBeenCalled();
  });

  it("returns 409 for another user's case-insensitive lookup", async () => {
    lookup.mockResolvedValue({
      ...user,
      userId: "other-user",
      [field]: next.toUpperCase(),
    } as User);
    await expect(updateField()).rejects.toMatchObject({ httpCode: 409 });
    expect(save).not.toHaveBeenCalled();
  });

  it("rejects a wrong password before checking availability", async () => {
    compare.mockResolvedValue(false);
    await expect(updateField()).rejects.toMatchObject({ httpCode: 401 });
    expect(lookup).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });

  it.each(["lookup", "save"])("propagates an error at %s", async (boundary) => {
    const error = new Error("update failed");
    (boundary === "lookup" ? lookup : save).mockRejectedValue(error);
    await expect(updateField()).rejects.toBe(error);
  });
});

describe("UserService profile pictures", () => {
  const updatedDto = { ...dto, profilePictureUrl: "new-image" };

  beforeEach(() => {
    jest.mocked(user.toUserDto).mockReturnValue(updatedDto);
  });

  it("uploads and saves the replacement before deleting the old image and returning the new DTO", async () => {
    dao.updateUser.mockImplementationOnce(async (savedUser) => {
      expect(savedUser).toBe(user);
      expect(savedUser).toMatchObject({
        profilePictureUrl: "new-image",
        updatedAt: new Date(now),
      });
      expect(storage.deleteProfilePicture).not.toHaveBeenCalled();
    });

    expect(await service.updateProfilePicture("token", picture)).toBe(updatedDto);
    expect(storage.uploadProfilePicture).toHaveBeenCalledWith(
      "user-id",
      "image-hash",
      picture.imageBytesAsBase64String,
      "png",
    );
    expect(dao.updateUser).toHaveBeenCalledTimes(1);
    expect(storage.deleteProfilePicture).toHaveBeenCalledWith("old-image", "user-id");
    expect(storage.deleteProfilePicture).toHaveBeenCalledTimes(1);
    expect(user).toMatchObject({ profilePictureUrl: "new-image", updatedAt: new Date(now) });
    expect(user.toUserDto).toHaveBeenCalledTimes(1);
  });

  it("skips old-image deletion when the user had no image", async () => {
    user.profilePictureUrl = "";

    expect(await service.updateProfilePicture("token", picture)).toBe(updatedDto);
    expect(dao.updateUser).toHaveBeenCalledWith(user);
    expect(user.profilePictureUrl).toBe("new-image");
    expect(storage.deleteProfilePicture).not.toHaveBeenCalled();
  });

  it.each([new Error("upload failed"), "upload failed"])(
    "does not change, delete or save anything when upload fails: %p",
    async (error) => {
      const previousUpdatedAt = user.updatedAt;
      storage.uploadProfilePicture.mockRejectedValue(error);

      await expect(service.updateProfilePicture("token", picture)).rejects.toBe(error);

      expect(user.profilePictureUrl).toBe("old-image");
      expect(user.updatedAt).toBe(previousUpdatedAt);
      expect(storage.deleteProfilePicture).not.toHaveBeenCalled();
      expect(dao.updateUser).not.toHaveBeenCalled();
      expect(user.toUserDto).not.toHaveBeenCalled();
    },
  );

  it("returns the existing user without saving, deleting or changing its timestamp for the same URL", async () => {
    const previousUpdatedAt = user.updatedAt;
    storage.uploadProfilePicture.mockResolvedValue("old-image");
    jest.mocked(user.toUserDto).mockReturnValue(dto);

    expect(await service.updateProfilePicture("token", picture)).toBe(dto);

    expect(storage.uploadProfilePicture).toHaveBeenCalledTimes(1);
    expect(user.profilePictureUrl).toBe("old-image");
    expect(user.updatedAt).toBe(previousUpdatedAt);
    expect(dao.updateUser).not.toHaveBeenCalled();
    expect(storage.deleteProfilePicture).not.toHaveBeenCalled();
  });

  it.each([new Error("delete failed"), "delete failed"])(
    "logs an old-image deletion failure and returns the saved replacement without rollback: %p",
    async (error) => {
      storage.deleteProfilePicture.mockRejectedValueOnce(error);

      expect(await service.updateProfilePicture("token", picture)).toBe(updatedDto);

      expect(dao.updateUser).toHaveBeenCalledTimes(1);
      expect(dao.updateUser).toHaveBeenCalledWith(user);
      expect(user).toMatchObject({ profilePictureUrl: "new-image", updatedAt: new Date(now) });
      expect(storage.deleteProfilePicture).toHaveBeenCalledTimes(1);
      expect(storage.deleteProfilePicture).toHaveBeenCalledWith("old-image", "user-id");
      expect(console.error).toHaveBeenCalled();
      expect(jest.mocked(console.error).mock.calls.flat().map(String).join(" ")).toContain(
        "delete failed",
      );
    },
  );

  it("waits for saving to finish before attempting old-image deletion", async () => {
    let finishSave!: () => void;
    let signalSaveStarted!: () => void;
    const savePending = new Promise<void>((resolve) => {
      finishSave = resolve;
    });
    const saveStarted = new Promise<void>((resolve) => {
      signalSaveStarted = resolve;
    });
    dao.updateUser.mockImplementationOnce(() => {
      signalSaveStarted();
      return savePending;
    });

    const updating = service.updateProfilePicture("token", picture);
    await saveStarted;
    try {
      expect(storage.deleteProfilePicture).not.toHaveBeenCalled();
      expect(user.toUserDto).not.toHaveBeenCalled();
    } finally {
      finishSave();
    }

    expect(await updating).toBe(updatedDto);
    expect(storage.deleteProfilePicture).toHaveBeenCalledWith("old-image", "user-id");
  });

  it("waits for the old-image deletion attempt before returning the saved user", async () => {
    let finishDeletion!: () => void;
    let signalDeletionStarted!: () => void;
    const deletionPending = new Promise<void>((resolve) => {
      finishDeletion = resolve;
    });
    const deletionStarted = new Promise<void>((resolve) => {
      signalDeletionStarted = resolve;
    });
    storage.deleteProfilePicture.mockImplementationOnce(() => {
      signalDeletionStarted();
      return deletionPending;
    });
    let returned = false;

    const updating = service.updateProfilePicture("token", picture).then((result) => {
      returned = true;
      return result;
    });
    await deletionStarted;
    // Let a prematurely returned service promise settle while cleanup remains pending.
    await Promise.resolve();
    try {
      expect(dao.updateUser).toHaveBeenCalledTimes(1);
      expect(returned).toBe(false);
    } finally {
      finishDeletion();
    }

    expect(await updating).toBe(updatedDto);
  });

  it.each(["old-image", ""])(
    "deletes only the new upload and returns an error when saving fails (old URL %j)",
    async (oldUrl) => {
      user.profilePictureUrl = oldUrl;
      dao.updateUser.mockRejectedValue(new Error("save failed"));

      await expect(service.updateProfilePicture("token", picture)).rejects.toThrow();

      expect(dao.updateUser).toHaveBeenCalledTimes(1);
      expect(storage.deleteProfilePicture).toHaveBeenCalledTimes(1);
      expect(storage.deleteProfilePicture).toHaveBeenCalledWith("new-image", "user-id");
      expect(user.toUserDto).not.toHaveBeenCalled();
    },
  );

  it("still returns an error and preserves the old image if cleanup of an unsaved upload also fails", async () => {
    dao.updateUser.mockRejectedValue(new Error("save failed"));
    storage.deleteProfilePicture.mockRejectedValue(new Error("cleanup failed"));

    await expect(service.updateProfilePicture("token", picture)).rejects.toThrow();

    expect(storage.deleteProfilePicture).toHaveBeenCalledTimes(1);
    expect(storage.deleteProfilePicture).toHaveBeenCalledWith("new-image", "user-id");
    expect(user.toUserDto).not.toHaveBeenCalled();
  });
});

describe("UserService authorization gates", () => {
  it.each(["session", "password", "username", "email", "picture"])(
    "stops %s operations before account changes when auth is invalid",
    async (operation) => {
      auth.isAuthTokenValid.mockResolvedValue({ valid: false, reason: "invalid token" });
      const actions: Record<string, () => Promise<unknown>> = {
        session: () => service.validateSession("token"),
        password: () => service.updatePassword("token", { password: "old", newPassword: "new" }),
        username: () =>
          service.updateUsername("token", { password: "password", newUsername: "Bob" }),
        email: () =>
          service.updateEmail("token", { password: "password", newEmail: "bob@example.com" }),
        picture: () => service.updateProfilePicture("token", picture),
      };
      await expect(actions[operation]!()).rejects.toMatchObject({ httpCode: 401 });
      expect(dao.getUserById).not.toHaveBeenCalled();
      expect(compare).not.toHaveBeenCalled();
      expect(hashPassword).not.toHaveBeenCalled();
      expect(storage.uploadProfilePicture).not.toHaveBeenCalled();
      expect(dao.updateUser).not.toHaveBeenCalled();
      expect(dao.updateUsername).not.toHaveBeenCalled();
      expect(dao.updateEmail).not.toHaveBeenCalled();
      expect(auth.createShortTermAuthToken).not.toHaveBeenCalled();
    },
  );

  it("propagates logout validation errors without revoking sessions", async () => {
    const error = new Error("auth unavailable");
    auth.isAuthTokenValid.mockRejectedValue(error);
    await expect(service.logoutUser("token", { invalidateLongTermAuth: true })).rejects.toBe(error);
    expect(auth.revokeAuthToken).not.toHaveBeenCalled();
    expect(auth.revokeAllLongTermAuthTokens).not.toHaveBeenCalled();
  });
});

describe("UserService password dependency failures", () => {
  it.each(["compare", "hash", "revoke short", "revoke long", "create token"])(
    "propagates %s errors and stops subsequent steps",
    async (boundary) => {
      const error = new Error("password update failed");
      if (boundary === "compare") compare.mockRejectedValue(error);
      if (boundary === "hash") hashPassword.mockRejectedValue(error);
      if (boundary === "revoke short") auth.revokeAuthToken.mockRejectedValue(error);
      if (boundary === "revoke long") auth.revokeAllLongTermAuthTokens.mockRejectedValue(error);
      if (boundary === "create token") auth.createShortTermAuthToken.mockRejectedValue(error);
      await expect(
        service.updatePassword("token", { password: "old", newPassword: "new" }),
      ).rejects.toBe(error);
      if (boundary === "compare" || boundary === "hash") {
        expect(dao.updateUser).not.toHaveBeenCalled();
        expect(auth.revokeAuthToken).not.toHaveBeenCalled();
      }
      if (boundary === "revoke short")
        expect(auth.revokeAllLongTermAuthTokens).not.toHaveBeenCalled();
      if (boundary !== "create token") expect(auth.createShortTermAuthToken).not.toHaveBeenCalled();
    },
  );
});
