import { sql } from "drizzle-orm";
import type { getDb } from "./db";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

// Same SQL as drizzle/0043_belly_quiz.sql. CREATE IF NOT EXISTS is safe to repeat.
const CREATE_BELLY_QUIZ_LEADS = `
CREATE TABLE IF NOT EXISTS \`belly_quiz_leads\` (
  \`id\` int AUTO_INCREMENT NOT NULL,
  \`email\` varchar(320) NOT NULL,
  \`firstName\` varchar(120) NULL,
  \`bellyType\` varchar(40) NOT NULL,
  \`answersJson\` text NOT NULL,
  \`scoresJson\` text NOT NULL,
  \`resultToken\` varchar(64) NOT NULL,
  \`subscriberId\` int NULL,
  \`createdAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  \`updatedAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT \`belly_quiz_leads_id\` PRIMARY KEY(\`id\`),
  UNIQUE KEY \`belly_quiz_leads_email\` (\`email\`),
  UNIQUE KEY \`belly_quiz_leads_token\` (\`resultToken\`)
)
`;

let ready: Promise<void> | null = null;

/** Idempotent belly quiz lead table. Safe on every boot. Does not email anyone. */
export async function ensureBellyQuizSchema(db: Db): Promise<void> {
  if (!ready) {
    ready = (async () => {
      await db.execute(sql.raw(CREATE_BELLY_QUIZ_LEADS));
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  await ready;
}
