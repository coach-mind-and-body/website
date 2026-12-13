import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { publicRecipeShare, recipeShareFields } from "./recipeShare";

const locked = {
  slug: "locked-truffle-bites",
  title: "Locked Truffle Bites",
  description: "A hidden truffle ratio that stays in the vault.",
  imageUrl: "https://cdn.example/locked-truffle.jpg",
  isPublished: true,
  availableFrom: "2026-12-25T07:00:00.000Z",
  ingredients: "secret truffle oil",
  steps: "fold in the truffle",
  notes: "coach-only truffle note",
};

const beforeUnlock = new Date("2026-12-25T06:59:59.000Z");
const atUnlock = new Date("2026-12-25T07:00:00.000Z");

describe("public recipe share", () => {
  it("hides a locked recipe from the share preview, including its title and photo", () => {
    expect(publicRecipeShare(locked, beforeUnlock)).toBeNull();

    const fields = recipeShareFields(locked, beforeUnlock);
    const blob = JSON.stringify(fields);
    expect(blob).not.toContain("Locked Truffle");
    expect(blob).not.toContain("hidden truffle");
    expect(blob).not.toContain("locked-truffle.jpg");
    expect(blob).not.toContain("secret truffle oil");
    expect(blob).not.toContain("fold in the truffle");
    expect(blob).not.toContain("coach-only truffle");
    expect(fields.openGraph).toBeUndefined();
    expect(fields.twitter).toBeUndefined();
    expect(fields.title).toEqual({ absolute: "Recipe | Mind & Body Reset Habit Tracker" });
  });

  it("shows the title, short line, public url, and image once the recipe unlocks", () => {
    expect(publicRecipeShare(locked, beforeUnlock)).toBeNull();
    const preview = publicRecipeShare(locked, atUnlock);
    expect(preview).toEqual({
      title: "Locked Truffle Bites",
      description: "A hidden truffle ratio that stays in the vault.",
      url: "https://mindandbodyresetcoach.com/habit-tracker/recipes/locked-truffle-bites",
      imageUrl: "https://cdn.example/locked-truffle.jpg",
    });
    expect(JSON.stringify(preview)).not.toContain("secret truffle oil");
    expect(JSON.stringify(preview)).not.toContain("fold in the truffle");
    expect(JSON.stringify(preview)).not.toContain("coach-only truffle");

    const fields = recipeShareFields(locked, atUnlock);
    expect(fields.openGraph).toMatchObject({
      title: "Locked Truffle Bites",
      description: "A hidden truffle ratio that stays in the vault.",
      url: "https://mindandbodyresetcoach.com/habit-tracker/recipes/locked-truffle-bites",
      images: [{ url: "https://cdn.example/locked-truffle.jpg", alt: "Locked Truffle Bites" }],
    });
    expect(fields.twitter).toMatchObject({
      card: "summary_large_image",
      title: "Locked Truffle Bites",
      images: ["https://cdn.example/locked-truffle.jpg"],
    });
  });

  it("hides an unpublished recipe and skips the image when there isn't one", () => {
    expect(
      publicRecipeShare(
        { ...locked, isPublished: false, availableFrom: null },
        atUnlock
      )
    ).toBeNull();

    const preview = publicRecipeShare(
      {
        slug: "plain-oats",
        title: "Plain Oats",
        description: "   Warm oats\nwith cinnamon.  ",
        imageUrl: "  ",
        isPublished: true,
        availableFrom: null,
      },
      atUnlock
    );
    expect(preview).toEqual({
      title: "Plain Oats",
      description: "Warm oats with cinnamon.",
      url: "https://mindandbodyresetcoach.com/habit-tracker/recipes/plain-oats",
    });
    expect(preview).not.toHaveProperty("imageUrl");
    expect(recipeShareFields(
      {
        slug: "plain-oats",
        title: "Plain Oats",
        description: null,
        imageUrl: "/photos/oats.jpg",
        isPublished: true,
        availableFrom: null,
      },
      atUnlock
    ).openGraph).toMatchObject({
      description: "A protein-forward recipe from Lee Anne's vault.",
      images: [{ url: "https://mindandbodyresetcoach.com/photos/oats.jpg", alt: "Plain Oats" }],
    });
  });

  it("loads the preview through the gated helper and not the ingredient columns", () => {
    const source = readFileSync("app/habit-tracker/recipes/[slug]/page.tsx", "utf8");
    expect(source).toContain("recipeShareFields");
    expect(source).toContain("noindexWithoutInheritedCanonical");
    expect(source).not.toContain("ingredientsJson");
    expect(source).not.toContain("stepsJson");
    expect(source).not.toContain("notes:");
  });
});
