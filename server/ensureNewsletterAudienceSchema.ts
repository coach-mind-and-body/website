import { sql } from "drizzle-orm";
import type { getDb } from "./db";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

// Same SQL as drizzle/0040_gift_calendar_audience.sql. MODIFY is safe to repeat.
const MODIFY_AUDIENCE = `ALTER TABLE \`email_newsletters\`
  MODIFY COLUMN \`audienceGroup\` ENUM('finance','health','all','snack_hack','real_food_reset','gift_calendar') NOT NULL DEFAULT 'health'`;

let ready: Promise<void> | null = null;

/** Idempotent: lets newsletters be sent to the gift calendar audience. */
export async function ensureNewsletterAudienceSchema(db: Db): Promise<void> {
  if (!ready) {
    ready = (async () => {
      await db.execute(sql.raw(MODIFY_AUDIENCE));
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  await ready;
}
