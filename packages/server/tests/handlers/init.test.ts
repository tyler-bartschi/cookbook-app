import { jest } from "@jest/globals";
const daoFactory = {};
const storageFactory = {};
const userService = {};
const authService = {};
const dao = jest.fn(function () {
  return daoFactory;
});
const storage = jest.fn(function () {
  return storageFactory;
});
const user = jest.fn(function () {
  return userService;
});
const auth = jest.fn(function () {
  return authService;
});
jest.unstable_mockModule("../../src/dao/dynamo/factory/DynamoDaoFactory.js", () => ({
  DynamoDaoFactory: dao,
}));
jest.unstable_mockModule("../../src/storage/s3/factory/S3StorageFactory.js", () => ({
  S3StorageFactory: storage,
}));
jest.unstable_mockModule("../../src/service/UserService.js", () => ({ UserService: user }));
jest.unstable_mockModule("../../src/service/AuthService.js", () => ({ AuthService: auth }));
const { initServices } = await import("../../src/handlers/init.js");
beforeEach(() => jest.clearAllMocks());

describe("initServices", () => {
  it("wires services to the same DAO factory and supplies image storage to UserService", () => {
    expect(initServices()).toEqual({ userService, authService });
    expect(dao).toHaveBeenCalledTimes(1);
    expect(storage).toHaveBeenCalledTimes(1);
    expect(user).toHaveBeenCalledWith(daoFactory, storageFactory);
    expect(auth).toHaveBeenCalledWith(daoFactory);
  });

  it.each(["dao", "storage", "user", "auth"])("propagates %s construction errors", (boundary) => {
    const error = new Error("construction failed");
    ({ dao, storage, user, auth })[boundary]!.mockImplementationOnce(function () {
      throw error;
    });
    expect(initServices).toThrow(error);
  });
});
