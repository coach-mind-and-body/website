import { generateObject } from "ai";
import { google, type GoogleLanguageModelOptions } from "@ai-sdk/google";
import { z } from "zod";

/**
 * Gemini 3.8 Flash is the current stable Flash model ID on the Gemini API.
 * Installed `@ai-sdk/google@3.0.70` accepts any `gemini-*` string even though
 * its catalog only lists models through 3.1; this repo already calls
 * `gemini-3.5-flash` the same way.
 */
export const FOOD_IMAGE_MODEL_ID = "gemini-3.8-flash";

/**
 * Gemini 3.8 Flash supports `low` | `medium` | `high` only. `minimal` and
 * `thinkingBudget: 0` are rejected by the API, so `low` is the fastest valid
 * thinking setting for this model.
 */
export const FOOD_IMAGE_THINKING_LEVEL = "low" as const;

export const foodImageEstimateSchema = z.object({
  foodName: z
    .string()
    .describe(
      "A descriptive name for the food identified in the image, incorporating the user's hint if provided."
    ),
  calories: z.number().describe("Estimated total calories"),
  protein: z.number().describe("Estimated protein in grams"),
  carbs: z.number().describe("Estimated carbohydrates in grams"),
  fat: z.number().describe("Estimated fat in grams"),
  fiber: z.number().describe("Estimated fiber in grams"),
});

export type FoodImageEstimate = z.infer<typeof foodImageEstimateSchema>;

export function stripFoodImageBase64(imageBase64: string): string {
  return imageBase64.replace(/^data:image\/\w+;base64,/, "");
}

export function buildFoodImagePrompt(userHint?: string): string {
  const hint = userHint
    ? `The user provided this hint about the portion/ingredients: "${userHint}".`
    : "";
  return `You are an expert nutritionist and calorie estimator. Analyze this image of food. ${hint} Estimate the macros and calories as accurately as possible for the entire visible portion or the portion described in the hint.`;
}

export async function analyzeFoodImage(input: {
  imageBase64: string;
  userHint?: string;
}): Promise<FoodImageEstimate> {
  const result = await generateObject({
    model: google(FOOD_IMAGE_MODEL_ID),
    schema: foodImageEstimateSchema,
    providerOptions: {
      google: {
        thinkingConfig: {
          thinkingLevel: FOOD_IMAGE_THINKING_LEVEL,
        },
      } satisfies GoogleLanguageModelOptions,
    },
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: buildFoodImagePrompt(input.userHint),
          },
          {
            type: "image",
            image: stripFoodImageBase64(input.imageBase64),
          },
        ],
      },
    ],
  });

  return result.object;
}
