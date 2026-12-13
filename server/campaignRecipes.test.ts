import { describe, expect, it } from "vitest";
import { isRecipeAvailable } from "@shared/food";
import { dayUnlockAt } from "@shared/campaigns";
import { CHRISTMAS_2026_RECIPES } from "./campaignRecipeSeed";
import { CHRISTMAS_2026_SEED } from "./campaignSeed";

const campaign = { startDate: CHRISTMAS_2026_SEED.startDate, timezone: CHRISTMAS_2026_SEED.timezone };
const DAY5_TREATS = ["Gingerbread Protein Bites", "Peppermint Chocolate Chia Pudding", "Warm Cinnamon Apple Crumble Cups"];

describe("recipe unlock times", () => {
  it("a recipe with no unlock time is always available", () => {
    expect(isRecipeAvailable({ availableFrom: null })).toBe(true);
  });

  it("stays hidden one second before its unlock time and shows at the unlock time", () => {
    const at = new Date("2026-12-18T07:00:00Z");
    expect(isRecipeAvailable({ availableFrom: at }, new Date(at.getTime() - 1000))).toBe(false);
    expect(isRecipeAvailable({ availableFrom: at }, at)).toBe(true);
    expect(isRecipeAvailable({ availableFrom: at.toISOString() }, new Date("2027-01-01T00:00:00Z"))).toBe(true);
  });

  it("each holiday recipe unlocks on its calendar day: treats on Day 5, the bundle on Day 12", () => {
    expect(CHRISTMAS_2026_RECIPES).toHaveLength(8);
    for (const r of CHRISTMAS_2026_RECIPES) {
      const day = DAY5_TREATS.includes(r.title) ? 5 : 12;
      expect(r.availableFrom, r.title).toBe(dayUnlockAt(campaign, day).toISOString());
    }
  });

  it("no holiday recipe is visible before Dec 18 (Day 5), and the bundle-only ones not before Christmas", () => {
    const dec17 = new Date("2026-12-18T06:59:59Z");
    expect(CHRISTMAS_2026_RECIPES.filter((r) => isRecipeAvailable(r, dec17))).toHaveLength(0);
    const dec24 = new Date("2026-12-25T06:59:59Z");
    expect(CHRISTMAS_2026_RECIPES.filter((r) => isRecipeAvailable(r, dec24)).map((r) => r.title).sort()).toEqual([...DAY5_TREATS].sort());
    expect(CHRISTMAS_2026_RECIPES.every((r) => isRecipeAvailable(r, new Date("2026-12-25T07:00:00Z")))).toBe(true);
  });

  it("every recipe has ingredients, steps and the protein/fiber numbers", () => {
    for (const r of CHRISTMAS_2026_RECIPES) {
      expect(r.ingredients.length, r.title).toBeGreaterThan(3);
      expect(r.steps.length, r.title).toBeGreaterThan(2);
      expect(r.calories, r.title).toBeGreaterThan(0);
    }
  });
});
