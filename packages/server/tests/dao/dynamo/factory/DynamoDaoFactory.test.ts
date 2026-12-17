import { jest } from "@jest/globals";
const authInstances: object[] = [];
const userInstances: object[] = [];
const auth = jest.fn(function () {
  const value = {};
  authInstances.push(value);
  return value;
});
const user = jest.fn(function () {
  const value = {};
  userInstances.push(value);
  return value;
});
jest.unstable_mockModule("../../../../src/dao/dynamo/DynamoAuthDao.js", () => ({
  DynamoAuthDao: auth,
}));
jest.unstable_mockModule("../../../../src/dao/dynamo/DynamoUserDao.js", () => ({
  DynamoUserDao: user,
}));
const { DynamoDaoFactory } = await import("../../../../src/dao/dynamo/factory/DynamoDaoFactory.js");
beforeEach(() => {
  jest.clearAllMocks();
  authInstances.length = 0;
  userInstances.length = 0;
});

describe("DynamoDaoFactory", () => {
  it("constructs each DAO once and returns the same instances on repeated access", () => {
    const factory = new DynamoDaoFactory();
    expect(factory.getAuthDao()).toBe(authInstances[0]);
    expect(factory.getAuthDao()).toBe(factory.getAuthDao());
    expect(factory.getUserDao()).toBe(userInstances[0]);
    expect(factory.getUserDao()).toBe(factory.getUserDao());
    expect(auth).toHaveBeenCalledTimes(1);
    expect(user).toHaveBeenCalledTimes(1);
  });

  it("keeps DAO instances separate between factories", () => {
    const first = new DynamoDaoFactory();
    const second = new DynamoDaoFactory();
    expect(first.getAuthDao()).not.toBe(second.getAuthDao());
    expect(first.getUserDao()).not.toBe(second.getUserDao());
  });
});
