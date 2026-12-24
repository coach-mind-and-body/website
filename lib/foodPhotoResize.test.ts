import { describe, expect, it } from "vitest";
import {
  FOOD_PHOTO_JPEG_QUALITY,
  FOOD_PHOTO_MAX_LONG_EDGE,
  foodPhotoTargetSize,
} from "./foodPhotoResize";

describe("foodPhotoTargetSize", () => {
  it("keeps the 1600px longest-edge cap and JPEG 0.7 quality used by meal scans", () => {
    expect(FOOD_PHOTO_MAX_LONG_EDGE).toBe(1600);
    expect(FOOD_PHOTO_JPEG_QUALITY).toBe(0.7);
  });

  it("leaves photos already within 1600px unchanged", () => {
    expect(foodPhotoTargetSize(1200, 800)).toEqual({ width: 1200, height: 800 });
    expect(foodPhotoTargetSize(1600, 900)).toEqual({ width: 1600, height: 900 });
  });

  it("scales landscape and portrait photos so the longest edge is 1600px", () => {
    expect(foodPhotoTargetSize(4032, 3024)).toEqual({ width: 1600, height: 1200 });
    expect(foodPhotoTargetSize(3024, 4032)).toEqual({ width: 1200, height: 1600 });
  });

  it("does not upscale and rejects empty dimensions", () => {
    expect(foodPhotoTargetSize(400, 300)).toEqual({ width: 400, height: 300 });
    expect(foodPhotoTargetSize(0, 100)).toEqual({ width: 1, height: 1 });
    expect(foodPhotoTargetSize(100, -4)).toEqual({ width: 1, height: 1 });
  });
});
