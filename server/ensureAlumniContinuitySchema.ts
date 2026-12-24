import { sql } from "drizzle-orm";
import type { getDb } from "./db";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

// Same SQL as drizzle/0042_alumni_continuity.sql. CREATE IF NOT EXISTS is safe to retry.
const CREATE_MEMBERSHIPS = `
CREATE TABLE IF NOT EXISTS \`alumni_continuity_memberships\` (
  \`id\` int AUTO_INCREMENT NOT NULL,
  \`userId\` int NOT NULL,
  \`email\` varchar(320) NOT NULL,
  \`status\` ENUM('active','paused','cancelled') NOT NULL DEFAULT 'cancelled',
  \`source\` ENUM('stripe','manual') NOT NULL DEFAULT 'stripe',
  \`stripeCustomerId\` varchar(255) NULL,
  \`stripeSubscriptionId\` varchar(255) NULL,
  \`stripeCheckoutSessionId\` varchar(255) NULL,
  \`currentPeriodEnd\` timestamp NULL,
  \`notes\` text NULL,
  \`createdAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  \`updatedAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`alumni_continuity_memberships_user\` (\`userId\`)
)
`;

const CREATE_DAY42 = `
CREATE TABLE IF NOT EXISTS \`day42_review_sends\` (
  \`id\` int AUTO_INCREMENT NOT NULL,
  \`enrollmentId\` int NOT NULL,
  \`userId\` int NOT NULL,
  \`email\` varchar(320) NOT NULL,
  \`sentAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`day42_review_sends_enrollment\` (\`enrollmentId\`)
)
`;

let ready: Promise<void> | null = null;

/** Idempotent Alumni Continuity + Day-42 tables. Safe on every boot. */
export async function ensureAlumniContinuitySchema(db: Db): Promise<void> {
  if (!ready) {
    ready = (async () => {
      await db.execute(sql.raw(CREATE_MEMBERSHIPS));
      await db.execute(sql.raw(CREATE_DAY42));
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  await ready;
}
