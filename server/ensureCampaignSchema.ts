import { sql, eq } from "drizzle-orm";
import type { getDb } from "./db";
import { recipes, seasonalCampaigns, seasonalCampaignDays } from "../drizzle/schema";
import { CHRISTMAS_2026_SEED } from "./campaignSeed";
import { CHRISTMAS_2026_RECIPES } from "./campaignRecipeSeed";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

// Same SQL as drizzle/0037_seasonal_campaigns.sql.
const CREATE_CAMPAIGNS = `
CREATE TABLE IF NOT EXISTS \`seasonal_campaigns\` (
  \`id\` int AUTO_INCREMENT NOT NULL,
  \`slug\` varchar(80) NOT NULL,
  \`title\` varchar(255) NOT NULL,
  \`subtitle\` text NULL,
  \`theme\` varchar(40) NOT NULL DEFAULT 'christmas',
  \`startDate\` date NOT NULL,
  \`timezone\` varchar(64) NOT NULL DEFAULT 'America/Denver',
  \`isActive\` boolean NOT NULL DEFAULT true,
  \`pushEnabled\` boolean NOT NULL DEFAULT true,
  \`createdAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT \`seasonal_campaigns_id\` PRIMARY KEY(\`id\`),
  UNIQUE KEY \`seasonal_campaigns_slug\` (\`slug\`)
)
`;

const CREATE_CAMPAIGN_DAYS = `
CREATE TABLE IF NOT EXISTS \`seasonal_campaign_days\` (
  \`id\` int AUTO_INCREMENT NOT NULL,
  \`campaignId\` int NOT NULL,
  \`dayNumber\` int NOT NULL,
  \`title\` varchar(255) NOT NULL,
  \`teaser\` varchar(255) NULL,
  \`description\` text NULL,
  \`giftType\` varchar(16) NOT NULL DEFAULT 'pdf',
  \`giftUrl\` varchar(1000) NULL,
  \`recipeBody\` text NULL,
  \`imageUrl\` varchar(1000) NULL,
  \`isBonus\` boolean NOT NULL DEFAULT false,
  \`pushMessage\` varchar(240) NULL,
  CONSTRAINT \`seasonal_campaign_days_id\` PRIMARY KEY(\`id\`),
  UNIQUE KEY \`seasonal_campaign_days_day\` (\`campaignId\`, \`dayNumber\`, \`isBonus\`)
)
`;

const CREATE_CAMPAIGN_SIGNUPS = `
CREATE TABLE IF NOT EXISTS \`seasonal_campaign_signups\` (
  \`id\` int AUTO_INCREMENT NOT NULL,
  \`campaignId\` int NOT NULL,
  \`email\` varchar(320) NOT NULL,
  \`firstName\` varchar(120) NULL,
  \`source\` varchar(8) NOT NULL DEFAULT 'web',
  \`userId\` int NULL,
  \`createdAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT \`seasonal_campaign_signups_id\` PRIMARY KEY(\`id\`),
  UNIQUE KEY \`seasonal_campaign_signups_email\` (\`campaignId\`, \`email\`)
)
`;

// Same SQL as drizzle/0038_recipes_available_from.sql.
const ADD_RECIPE_AVAILABLE_FROM = "ALTER TABLE `recipes` ADD COLUMN `availableFrom` timestamp NULL";

function isDuplicateColumn(err: unknown): boolean {
  const text = String((err as { code?: string })?.code ?? "") + String(err) + String((err as { cause?: unknown })?.cause ?? "");
  return text.includes("ER_DUP_FIELDNAME") || text.includes("Duplicate column") || text.includes("1060");
}

/** Add the campaign's recipes to the Food Vault once (by slug), each hidden until its day. */
export async function seedChristmasRecipes(db: Db): Promise<void> {
  for (const r of CHRISTMAS_2026_RECIPES) {
    const [existing] = await db.select({ id: recipes.id }).from(recipes).where(eq(recipes.slug, r.slug)).limit(1);
    if (existing) continue;
    await db.insert(recipes).values({
      slug: r.slug,
      title: r.title,
      description: r.description,
      source: "coach",
      tagsJson: JSON.stringify(r.tags),
      mealSlotsJson: JSON.stringify(r.mealSlots),
      prepMinutes: r.prepMinutes,
      cookMinutes: r.cookMinutes,
      servings: r.servings,
      calories: r.calories,
      protein: r.protein,
      carbs: r.carbs,
      fat: r.fat,
      fiber: r.fiber,
      ingredientsJson: JSON.stringify(r.ingredients),
      stepsJson: JSON.stringify(r.steps),
      notes: r.notes,
      showNutrition: true,
      isPublished: true,
      isFeatured: false,
      availableFrom: new Date(r.availableFrom),
    });
  }
}

/** Insert the Christmas campaign once. Never touches it again, so admin edits stick. */
export async function seedChristmasCampaign(db: Db): Promise<void> {
  const seed = CHRISTMAS_2026_SEED;
  const existing = await db.select({ id: seasonalCampaigns.id }).from(seasonalCampaigns).where(eq(seasonalCampaigns.slug, seed.slug)).limit(1);
  if (existing.length) return;
  await db.insert(seasonalCampaigns).values({
    slug: seed.slug,
    title: seed.title,
    subtitle: seed.subtitle,
    theme: seed.theme,
    startDate: seed.startDate,
    timezone: seed.timezone,
    isActive: true,
  });
  const [row] = await db.select({ id: seasonalCampaigns.id }).from(seasonalCampaigns).where(eq(seasonalCampaigns.slug, seed.slug)).limit(1);
  if (!row) return;
  await db.insert(seasonalCampaignDays).values(seed.days.map((d) => ({ ...d, campaignId: row.id })));
}

let ready: Promise<void> | null = null;

/** Idempotent campaign tables + one-time Christmas seed. Safe on every boot. */
export async function ensureCampaignSchema(db: Db): Promise<void> {
  if (!ready) {
    ready = (async () => {
      // First, so the Food Vault never runs without this column even if seeding below hiccups.
      try {
        await db.execute(sql.raw(ADD_RECIPE_AVAILABLE_FROM));
      } catch (err) {
        if (!isDuplicateColumn(err)) throw err;
      }
      await db.execute(sql.raw(CREATE_CAMPAIGNS));
      await db.execute(sql.raw(CREATE_CAMPAIGN_DAYS));
      await db.execute(sql.raw(CREATE_CAMPAIGN_SIGNUPS));
      await seedChristmasCampaign(db);
      await seedChristmasRecipes(db);
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  await ready;
}
