import { sql } from "drizzle-orm";
import type { getDb } from "./db";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

// Same SQL as drizzle/0039_campaign_push.sql. New databases already get the columns from ensureCampaignSchema.
const ADD_COLUMNS = [
  "ALTER TABLE `seasonal_campaigns` ADD `pushEnabled` boolean NOT NULL DEFAULT true",
  "ALTER TABLE `seasonal_campaign_days` ADD `pushMessage` varchar(240) NULL",
];

const CREATE_PUSH_RUNS = `
CREATE TABLE IF NOT EXISTS \`seasonal_campaign_push_runs\` (
  \`id\` int AUTO_INCREMENT NOT NULL,
  \`campaignId\` int NOT NULL,
  \`dayNumber\` int NOT NULL,
  \`sentCount\` int NOT NULL DEFAULT 0,
  \`createdAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT \`seasonal_campaign_push_runs_id\` PRIMARY KEY(\`id\`),
  UNIQUE KEY \`seasonal_campaign_push_runs_day\` (\`campaignId\`, \`dayNumber\`)
)
`;

function isDuplicateColumn(err: unknown): boolean {
  const text = String((err as { message?: string; code?: string })?.message ?? "") + String((err as { code?: string })?.code ?? "");
  const cause = (err as { cause?: { message?: string; code?: string } })?.cause;
  const all = text + String(cause?.message ?? "") + String(cause?.code ?? "");
  return all.includes("ER_DUP_FIELDNAME") || all.includes("Duplicate column") || all.includes("1060");
}

let ready: Promise<void> | null = null;

/** Idempotent: adds the push columns to existing campaign tables and the send-lock table. */
export async function ensureCampaignPushSchema(db: Db): Promise<void> {
  if (!ready) {
    ready = (async () => {
      for (const statement of ADD_COLUMNS) {
        try {
          await db.execute(sql.raw(statement));
        } catch (err) {
          if (!isDuplicateColumn(err)) throw err;
        }
      }
      await db.execute(sql.raw(CREATE_PUSH_RUNS));
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  await ready;
}
