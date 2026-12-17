import { jest } from "@jest/globals";
const instances: object[] = [];
const imageStorage = jest.fn(function () {
  const value = {};
  instances.push(value);
  return value;
});
jest.unstable_mockModule("../../../../src/storage/s3/S3ImageStorage.js", () => ({
  S3ImageStorage: imageStorage,
}));
const { S3StorageFactory } = await import("../../../../src/storage/s3/factory/S3StorageFactory.js");
beforeEach(() => {
  jest.clearAllMocks();
  instances.length = 0;
});

describe("S3StorageFactory", () => {
  it("constructs one storage implementation and reuses it for repeated access", () => {
    const factory = new S3StorageFactory();
    expect(factory.getImageStorage()).toBe(instances[0]);
    expect(factory.getImageStorage()).toBe(factory.getImageStorage());
    expect(imageStorage).toHaveBeenCalledTimes(1);
  });

  it("does not share storage instances between factories", () => {
    expect(new S3StorageFactory().getImageStorage()).not.toBe(
      new S3StorageFactory().getImageStorage(),
    );
  });
});
