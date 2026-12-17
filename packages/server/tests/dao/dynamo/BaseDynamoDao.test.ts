import { jest } from "@jest/globals";
import { BaseDynamoDao } from "../../../src/dao/dynamo/BaseDynamoDao.js";

class TestDao extends BaseDynamoDao {
  run<T>(operation: () => Promise<T>) {
    return this.doFailureReportingOperation(operation, "TestDao");
  }
}

describe("BaseDynamoDao", () => {
  it.each([null, undefined, 0, [], { result: true }])(
    "preserves a successful operation result %j",
    async (value) => {
      const operation = jest.fn<() => Promise<unknown>>().mockResolvedValue(value);
      expect(await new TestDao().run(operation)).toBe(value);
      expect(operation).toHaveBeenCalledTimes(1);
    },
  );

  it.each([new Error("offline"), "denied", null])(
    "wraps operation failure %p with the DAO name",
    async (error) => {
      const operation = jest.fn<() => Promise<never>>().mockRejectedValue(error);
      await expect(new TestDao().run(operation)).rejects.toMatchObject({
        message: `DataAccess Error from TestDao: ${error instanceof Error ? error.message : String(error)}`,
        code: "DataAccess",
      });
    },
  );

  it("also reports synchronous callback failures", async () => {
    await expect(
      new TestDao().run(() => {
        throw new Error("sync failure");
      }),
    ).rejects.toThrow("DataAccess Error from TestDao: sync failure");
  });
});
