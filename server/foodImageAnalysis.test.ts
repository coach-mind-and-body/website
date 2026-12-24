import { beforeEach, describe, expect, it, vi } from "vitest";

const generateObject = vi.hoisted(() => vi.fn());

vi.mock("ai", () => ({
  generateObject,
}));

vi.mock("@ai-sdk/google", () => ({
  google: (id: string) => id,
}));

import {
  FOOD_IMAGE_MODEL_ID,
  FOOD_IMAGE_THINKING_LEVEL,
  analyzeFoodImage,
  buildFoodImagePrompt,
  stripFoodImageBase64,
} from "./foodImageAnalysis";

const estimate = {
  foodName: "chicken burrito bowl",
  calories: 640,
  protein: 42,
  carbs: 58,
  fat: 22,
  fiber: 9,
};

describe("food image analysis helpers", () => {
  it("strips a data-URL prefix and leaves raw base64 alone", () => {
    expect(stripFoodImageBase64("data:image/jpeg;base64,abc123")).toBe("abc123");
    expect(stripFoodImageBase64("abc123")).toBe("abc123");
  });

  it("includes the user hint in the estimator prompt when one is provided", () => {
    expect(buildFoodImagePrompt()).not.toContain("user provided this hint");
    expect(buildFoodImagePrompt("1 cup rice")).toContain('hint about the portion/ingredients: "1 cup rice"');
  });
});

describe("analyzeFoodImage", () => {
  beforeEach(() => {
    generateObject.mockReset();
    generateObject.mockResolvedValue({ object: estimate });
  });

  it("calls Gemini 3.8 Flash with low thinking and the stripped photo", async () => {
    const result = await analyzeFoodImage({
      imageBase64: "data:image/jpeg;base64,Zm9vZA==",
      userHint: "large bowl",
    });

    expect(result).toEqual(estimate);
    expect(generateObject).toHaveBeenCalledTimes(1);
    const call = generateObject.mock.calls[0][0];
    expect(call.model).toBe(FOOD_IMAGE_MODEL_ID);
    expect(FOOD_IMAGE_MODEL_ID).toBe("gemini-3.8-flash");
    expect(FOOD_IMAGE_THINKING_LEVEL).toBe("low");
    expect(call.providerOptions).toEqual({
      google: {
        thinkingConfig: {
          thinkingLevel: "low",
        },
      },
    });
    expect(call.messages[0].content[0].text).toContain("large bowl");
    expect(call.messages[0].content[1]).toEqual({
      type: "image",
      image: "Zm9vZA==",
    });
  });
});
