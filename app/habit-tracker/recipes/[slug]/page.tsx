import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import RecipeDetailClient from "./RecipeDetailClient";
import { recipes } from "@/drizzle/schema";
import { noindexWithoutInheritedCanonical } from "@/lib/noindexMetadata";
import { recipeShareFields, type RecipeShareSource } from "@/lib/recipeShare";
import { getDb } from "@/server/db";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return noindexWithoutInheritedCanonical(recipeShareFields(await loadRecipeForShare(slug)));
}

async function loadRecipeForShare(slug: string): Promise<RecipeShareSource | null> {
  try {
    const db = await getDb();
    if (!db) return null;
    const [row] = await db
      .select({
        slug: recipes.slug,
        title: recipes.title,
        description: recipes.description,
        imageUrl: recipes.imageUrl,
        isPublished: recipes.isPublished,
        availableFrom: recipes.availableFrom,
      })
      .from(recipes)
      .where(eq(recipes.slug, slug))
      .limit(1);
    return row ?? null;
  } catch {
    return null;
  }
}

export default async function RecipeDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <RecipeDetailClient slug={slug} />;
}
