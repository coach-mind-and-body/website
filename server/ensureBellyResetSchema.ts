import { sql } from "drizzle-orm";
import type { getDb } from "./db";
import { BELLY_RESET_DEFAULT_START } from "@shared/bellyReset";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

const CREATE_SETTINGS = `
CREATE TABLE IF NOT EXISTS \`belly_reset_settings\` (
  \`id\` int NOT NULL,
  \`startDate\` date NOT NULL,
  \`updatedAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`)
)
`;

const CREATE_SIGNUPS = `
CREATE TABLE IF NOT EXISTS \`belly_reset_signups\` (
  \`id\` int AUTO_INCREMENT NOT NULL,
  \`email\` varchar(320) NOT NULL,
  \`firstName\` varchar(120) NULL,
  \`bellyType\` varchar(40) NULL,
  \`tagsJson\` text NULL,
  \`checkinsJson\` text NULL,
  \`scoreDay1\` int NULL,
  \`scoreDay5\` int NULL,
  \`claimToken\` varchar(64) NOT NULL,
  \`createdAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  \`updatedAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`belly_reset_signups_email\` (\`email\`)
)
`;

const CREATE_SENDS = `
CREATE TABLE IF NOT EXISTS \`belly_reset_email_sends\` (
  \`id\` int AUTO_INCREMENT NOT NULL,
  \`signupId\` int NOT NULL,
  \`step\` int NOT NULL,
  \`sentAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`belly_reset_email_sends_step\` (\`signupId\`, \`step\`)
)
`;

let ready: Promise<void> | null = null;

/** Idempotent Belly Reset tables + default Jan 4, 2027 start. Safe on every boot. */
export async function ensureBellyResetSchema(db: Db): Promise<void> {
  if (!ready) {
    ready = (async () => {
      await db.execute(sql.raw(CREATE_SETTINGS));
      await db.execute(sql.raw(CREATE_SIGNUPS));
      await db.execute(sql.raw(CREATE_SENDS));
      await db.execute(sql`
        INSERT IGNORE INTO belly_reset_settings (id, startDate)
        VALUES (1, ${BELLY_RESET_DEFAULT_START})
      `);
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  await ready;
}
