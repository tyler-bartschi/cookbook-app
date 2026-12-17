import { jest } from "@jest/globals";
const send = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const client = jest.fn(function () {
  return { send };
});
const put = jest.fn(function (input: unknown) {
  return { input, operation: "put" };
});
const remove = jest.fn(function (input: unknown) {
  return { input, operation: "delete" };
});
jest.unstable_mockModule("@aws-sdk/client-s3", () => ({
  S3Client: client,
  PutObjectCommand: put,
  DeleteObjectCommand: remove,
}));
jest.unstable_mockModule("../../../src/config/serverConfig.js", () => ({
  serverConfig: {
    profilePictures: {
      bucketName: "test-bucket",
      bucketRegion: "test-region",
      cloudfrontUrl: "https://cdn.example.com///",
    },
  },
}));
const { S3ImageStorage } = await import("../../../src/storage/s3/S3ImageStorage.js");
let storage: InstanceType<typeof S3ImageStorage>;
beforeEach(() => {
  jest.clearAllMocks();
  send.mockReset().mockResolvedValue({});
  storage = new S3ImageStorage();
});

describe("S3ImageStorage", () => {
  it("constructs a local mocked client for the configured region", () => {
    expect(client).toHaveBeenCalledWith({ region: "test-region" });
  });

  it.each(["png", "jpeg", "webp"])(
    "uploads decoded bytes with %s content type and a normalized CDN URL",
    async (extension) => {
      expect(await storage.uploadProfilePicture("user", "hash", "aGVsbG8=", extension)).toBe(
        `https://cdn.example.com/profile-pictures/user/hash.${extension}`,
      );
      expect(put).toHaveBeenCalledWith({
        Bucket: "test-bucket",
        Key: `profile-pictures/user/hash.${extension}`,
        Body: Buffer.from("hello"),
        ContentType: `image/${extension}`,
      });
      expect(send).toHaveBeenCalledWith({ operation: "put", input: expect.any(Object) });
    },
  );

  it.each([new Error("upload denied"), "upload denied"])(
    "wraps upload failures %p",
    async (error) => {
      send.mockRejectedValue(error);
      await expect(storage.uploadProfilePicture("user", "hash", "", "png")).rejects.toMatchObject({
        message: "upload denied",
        code: "ObjectUploadError",
      });
    },
  );

  it.each([undefined, "user"])(
    "deletes a profile image with optional ownership check %j",
    async (owner) => {
      await storage.deleteProfilePicture(
        "https://cdn.example.com/profile-pictures/user/photo.png?cache=1#fragment",
        owner,
      );
      expect(remove).toHaveBeenCalledWith({
        Bucket: "test-bucket",
        Key: "profile-pictures/user/photo.png",
      });
      expect(send).toHaveBeenCalledTimes(1);
    },
  );

  it.each([
    ["not a URL", undefined, "Invalid URL"],
    ["https://cdn.example.com/", undefined, "Invalid profile picture key"],
    ["https://cdn.example.com/other/image.png", undefined, "Invalid profile picture key"],
    [
      "https://cdn.example.com/profile-pictures/other/image.png",
      "user",
      "Profile picture does not belong to this user",
    ],
    [
      "https://cdn.example.com/profile-pictures/user-other/image.png",
      "user",
      "Profile picture does not belong to this user",
    ],
  ])("rejects invalid or unauthorized deletion %j", async (path, owner, message) => {
    await expect(storage.deleteProfilePicture(path!, owner)).rejects.toMatchObject({
      message: expect.stringContaining(message!),
      code: "ObjectDeleteError",
    });
    expect(send).not.toHaveBeenCalled();
  });

  it.each([new Error("delete denied"), "delete denied"])(
    "wraps deletion failures %p",
    async (error) => {
      send.mockRejectedValue(error);
      await expect(
        storage.deleteProfilePicture(
          "https://cdn.example.com/profile-pictures/user/photo.png",
          "user",
        ),
      ).rejects.toMatchObject({ message: "delete denied", code: "ObjectDeleteError" });
    },
  );
});
