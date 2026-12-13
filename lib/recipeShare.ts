import type { Metadata } from "next";
import { absoluteUrl } from "@shared/brand";
import { isRecipeAvailable } from "@shared/food";

/** Spoken in the share sheet, and used as the link-preview description. */
export const RECIPE_SHARE_FALLBACK = "A protein-forward recipe from Lee Anne's vault.";

const GENERIC_TITLE = "Recipe | Mind & Body Reset Habit Tracker";
const GENERIC_DESCRIPTION =
  "A protein-forward recipe from Lee Anne's vault — log it straight into your day.";

export type RecipeShareSource = {
  slug: string;
  title: string;
  description?: string | null;
  imageUrl?: string | null;
  isPublished: boolean;
  availableFrom?: Date | string | null;
};

export type RecipeSharePreview = {
  title: string;
  description: string;
  url: string;
  imageUrl?: string;
};

export function recipePublicUrl(slug: string): string {
  return absoluteUrl(`/habit-tracker/recipes/${encodeURIComponent(slug)}`);
}

/** One line for the share sheet and the link preview. Never the ingredient list. */
export function recipeShareLine(description?: string | null): string {
  const line = description?.replace(/\s+/g, " ").trim() ?? "";
  if (!line) return RECIPE_SHARE_FALLBACK;
  if (line.length <= 160) return line;
  return `${line.slice(0, 157).trimEnd()}…`;
}

function absoluteRecipeImage(src?: string | null): string | undefined {
  const image = src?.trim();
  if (!image) return undefined;
  return absoluteUrl(image);
}

/**
 * What a logged-out visitor's link preview may say.
 * Unpublished and still-locked recipes return null so the title, photo,
 * and description never reach the share card.
 */
export function publicRecipeShare(
  recipe: RecipeShareSource,
  now: Date = new Date()
): RecipeSharePreview | null {
  if (!recipe.isPublished || !isRecipeAvailable({ availableFrom: recipe.availableFrom ?? null }, now)) {
    return null;
  }
  const imageUrl = absoluteRecipeImage(recipe.imageUrl);
  return {
    title: recipe.title,
    description: recipeShareLine(recipe.description),
    url: recipePublicUrl(recipe.slug),
    ...(imageUrl ? { imageUrl } : {}),
  };
}

/** Page metadata for a recipe URL. Locked and missing recipes stay generic. */
export function recipeShareFields(
  recipe: RecipeShareSource | null,
  now: Date = new Date()
): Metadata {
  const preview = recipe ? publicRecipeShare(recipe, now) : null;
  if (!preview) {
    return {
      title: { absolute: GENERIC_TITLE },
      description: GENERIC_DESCRIPTION,
    };
  }
  return {
    title: { absolute: `${preview.title} | Mind & Body Reset` },
    description: preview.description,
    openGraph: {
      title: preview.title,
      description: preview.description,
      url: preview.url,
      siteName: "Mind and Body Reset",
      type: "website",
      ...(preview.imageUrl
        ? { images: [{ url: preview.imageUrl, alt: preview.title }] }
        : {}),
    },
    twitter: {
      card: preview.imageUrl ? "summary_large_image" : "summary",
      title: preview.title,
      description: preview.description,
      ...(preview.imageUrl ? { images: [preview.imageUrl] } : {}),
    },
  };
}
