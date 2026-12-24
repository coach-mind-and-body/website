import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
import type { User } from "../drizzle/schema";

const analyzeFoodImage = vi.hoisted(() => vi.fn());

vi.mock("./db", () => ({
  getDb: vi.fn(async () => null),
}));

vi.mock("./storage", () => ({
  privateFoodLogStorageReady: vi.fn(() => false),
  privateStoragePut: vi.fn(),
}));

vi.mock("./foodImageAnalysis", async () => {
  const actual = await vi.importActual<typeof import("./foodImageAnalysis")>(
    "./foodImageAnalysis"
  );
  return {
    ...actual,
    analyzeFoodImage,
  };
});

import { caloriesRouter } from "./routers/calories";

const estimate = {
  foodName: "oatmeal",
  calories: 150,
  protein: 5,
  carbs: 27,
  fat: 3,
  fiber: 4,
};

function authContext(): TrpcContext {
  return {
    req: new Request("https://example.com/api/trpc"),
    user: { id: 42, email: "client@example.com", role: "user" } as User,
  };
}

describe("calories.analyzeFoodImage", () => {
  beforeEach(() => {
    analyzeFoodImage.mockReset();
    analyzeFoodImage.mockResolvedValue(estimate);
  });

  it("returns the estimator result for a signed-in client", async () => {
    const caller = caloriesRouter.createCaller(authContext());
    const result = await caller.analyzeFoodImage({
      imageBase64: "data:image/jpeg;base64,Zm9vZA==",
      userHint: "1 cup",
    });

    expect(result).toEqual(estimate);
    expect(analyzeFoodImage).toHaveBeenCalledWith({
      imageBase64: "data:image/jpeg;base64,Zm9vZA==",
      userHint: "1 cup",
    });
  });

  it("requires a device id for guest estimates", async () => {
    const caller = caloriesRouter.createCaller({
      req: new Request("https://example.com/api/trpc"),
      user: null,
    });

    await expect(
      caller.analyzeFoodImage({
        imageBase64: "data:image/jpeg;base64,Zm9vZA==",
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(analyzeFoodImage).not.toHaveBeenCalled();
  });

  it("lets a guest with a device id run an estimate", async () => {
    const caller = caloriesRouter.createCaller({
      req: new Request("https://example.com/api/trpc"),
      user: null,
    });

    const result = await caller.analyzeFoodImage({
      imageBase64: "Zm9vZA==",
      deviceId: "guest-device-food-image",
    });

    expect(result).toEqual(estimate);
    expect(analyzeFoodImage).toHaveBeenCalledOnce();
  });
});
