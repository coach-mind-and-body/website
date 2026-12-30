import { sql } from "drizzle-orm";
import type { getDb } from "./db";
import {
  BELLY_RESET_DEFAULT_START,
  BELLY_RESET_OLD_DEFAULT_START,
  DEFAULT_RAMP_GOALS,
  RAMP_DEFAULT_END,
  RAMP_DEFAULT_START,
} from "@shared/bellyReset";
import {
  KICKSTART_DEFAULT_DEADLINE,
  REMARKETING_EMAIL_DEFAULTS,
  REMARKETING_EMAIL_PREVIOUS_DEFAULTS,
} from "@shared/bellyResetRemarketing";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

function isAlreadyApplied(err: unknown): boolean {
  const text = String((err as { code?: string })?.code ?? "") + String(err) + String((err as { cause?: unknown })?.cause ?? "");
  return (
    text.includes("ER_DUP_FIELDNAME") ||
    text.includes("Duplicate column") ||
    text.includes("1060") ||
    text.includes("ER_DUP_KEYNAME")
  );
}

async function runIgnoring(db: Db, statement: string): Promise<void> {
  try {
    await db.execute(sql.raw(statement));
  } catch (err) {
    if (isAlreadyApplied(err)) return;
    throw err;
  }
}

const CREATE_SETTINGS = `
CREATE TABLE IF NOT EXISTS \`belly_reset_settings\` (
  \`id\` int NOT NULL,
  \`startDate\` date NOT NULL,
  \`rampStartDate\` date NULL,
  \`rampEndDate\` date NULL,
  \`remarketingEnabled\` boolean NOT NULL DEFAULT false,
  \`appDownloadUrl\` varchar(1000) NULL,
  \`facebookGroupUrl\` varchar(1000) NULL,
  \`kickstartDeadline\` varchar(16) NULL,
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
  \`paidAt\` timestamp NULL,
  \`stripeSessionId\` varchar(255) NULL,
  \`referralCode\` varchar(24) NULL,
  \`referredByCode\` varchar(24) NULL,
  \`kickstartToken\` varchar(64) NULL,
  \`kickstartUsedAt\` timestamp NULL,
  \`scoreDay0Json\` text NULL,
  \`scoreDay1Json\` text NULL,
  \`scoreDay5Json\` text NULL,
  \`rewardEarnedAt\` timestamp NULL,
  \`rewardChoice\` varchar(40) NULL,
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

const CREATE_PENDING = `
CREATE TABLE IF NOT EXISTS \`belly_reset_pending_checkouts\` (
  \`id\` int AUTO_INCREMENT NOT NULL,
  \`email\` varchar(320) NOT NULL,
  \`firstName\` varchar(120) NULL,
  \`bellyType\` varchar(40) NULL,
  \`referredByCode\` varchar(24) NULL,
  \`stripeSessionId\` varchar(255) NOT NULL,
  \`createdAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`belly_reset_pending_session\` (\`stripeSessionId\`)
)
`;

const CREATE_RAMP_SIGNUPS = `
CREATE TABLE IF NOT EXISTS \`belly_reset_ramp_signups\` (
  \`id\` int AUTO_INCREMENT NOT NULL,
  \`email\` varchar(320) NOT NULL,
  \`firstName\` varchar(120) NULL,
  \`bellyType\` varchar(40) NULL,
  \`source\` varchar(24) NOT NULL DEFAULT 'free',
  \`rampStartedAt\` timestamp NULL,
  \`createdAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`belly_reset_ramp_email\` (\`email\`)
)
`;

const CREATE_RAMP_GOALS = `
CREATE TABLE IF NOT EXISTS \`belly_reset_ramp_goals\` (
  \`dayIndex\` int NOT NULL,
  \`subject\` varchar(255) NOT NULL,
  \`body\` text NOT NULL,
  \`weekChallenge\` text NULL,
  PRIMARY KEY (\`dayIndex\`)
)
`;

const CREATE_RAMP_SENDS = `
CREATE TABLE IF NOT EXISTS \`belly_reset_ramp_sends\` (
  \`id\` int AUTO_INCREMENT NOT NULL,
  \`signupId\` int NOT NULL,
  \`dayIndex\` int NOT NULL,
  \`sentAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`belly_reset_ramp_sends_day\` (\`signupId\`, \`dayIndex\`)
)
`;

const CREATE_GIVEAWAY_ENTRIES = `
CREATE TABLE IF NOT EXISTS \`belly_reset_giveaway_entries\` (
  \`id\` int AUTO_INCREMENT NOT NULL,
  \`dayDate\` date NOT NULL,
  \`name\` varchar(120) NOT NULL,
  \`email\` varchar(320) NOT NULL,
  \`posted\` text NOT NULL,
  \`link\` varchar(1000) NULL,
  \`createdAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`)
)
`;

const CREATE_GIVEAWAY_DRAWS = `
CREATE TABLE IF NOT EXISTS \`belly_reset_giveaway_draws\` (
  \`id\` int AUTO_INCREMENT NOT NULL,
  \`dayDate\` date NOT NULL,
  \`winnerEntryId\` int NOT NULL,
  \`winnerName\` varchar(120) NOT NULL,
  \`winnerEmail\` varchar(320) NOT NULL,
  \`drawnAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`)
)
`;

const CREATE_REMARKET_SENDS = `
CREATE TABLE IF NOT EXISTS \`belly_reset_remarketing_sends\` (
  \`id\` int AUTO_INCREMENT NOT NULL,
  \`email\` varchar(320) NOT NULL,
  \`step\` int NOT NULL,
  \`sentAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`belly_reset_remarketing_step\` (\`email\`, \`step\`)
)
`;

const CREATE_REMARKET_EMAILS = `
CREATE TABLE IF NOT EXISTS \`belly_reset_remarketing_emails\` (
  \`emailKey\` varchar(40) NOT NULL,
  \`step\` int NOT NULL,
  \`subject\` varchar(255) NOT NULL,
  \`preview\` varchar(255) NOT NULL,
  \`body\` text NOT NULL,
  \`ctaLabel\` varchar(255) NOT NULL,
  \`ctaKind\` varchar(24) NOT NULL,
  \`secondaryCtaLabel\` varchar(255) NULL,
  \`secondaryCtaKind\` varchar(24) NULL,
  \`editedAt\` timestamp NULL,
  \`updatedAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (\`emailKey\`)
)
`;

const CREATE_CHRISTMAS_KICKSTART = `
CREATE TABLE IF NOT EXISTS \`belly_reset_christmas_kickstart\` (
  \`id\` int AUTO_INCREMENT NOT NULL,
  \`email\` varchar(320) NOT NULL,
  \`token\` varchar(64) NOT NULL,
  \`usedAt\` timestamp NULL,
  \`createdAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`belly_reset_christmas_kickstart_email\` (\`email\`),
  UNIQUE KEY \`belly_reset_christmas_kickstart_token\` (\`token\`)
)
`;

let ready: Promise<void> | null = null;

/** Idempotent Belly Reset tables. Safe on every boot. Remarketing stays off. */
export async function ensureBellyResetSchema(db: Db): Promise<void> {
  if (!ready) {
    ready = (async () => {
      await db.execute(sql.raw(CREATE_SETTINGS));
      await db.execute(sql.raw(CREATE_SIGNUPS));
      await db.execute(sql.raw(CREATE_SENDS));
      await db.execute(sql.raw(CREATE_PENDING));
      await db.execute(sql.raw(CREATE_RAMP_SIGNUPS));
      await db.execute(sql.raw(CREATE_RAMP_GOALS));
      await db.execute(sql.raw(CREATE_RAMP_SENDS));
      await db.execute(sql.raw(CREATE_GIVEAWAY_ENTRIES));
      await db.execute(sql.raw(CREATE_GIVEAWAY_DRAWS));
      await db.execute(sql.raw(CREATE_REMARKET_SENDS));
      await db.execute(sql.raw(CREATE_REMARKET_EMAILS));
      await db.execute(sql.raw(CREATE_CHRISTMAS_KICKSTART));

      await runIgnoring(db, "ALTER TABLE `belly_reset_settings` ADD COLUMN `rampStartDate` date NULL");
      await runIgnoring(db, "ALTER TABLE `belly_reset_settings` ADD COLUMN `rampEndDate` date NULL");
      await runIgnoring(
        db,
        "ALTER TABLE `belly_reset_settings` ADD COLUMN `remarketingEnabled` boolean NOT NULL DEFAULT false"
      );
      await runIgnoring(db, "ALTER TABLE `belly_reset_settings` ADD COLUMN `appDownloadUrl` varchar(1000) NULL");
      await runIgnoring(db, "ALTER TABLE `belly_reset_settings` ADD COLUMN `facebookGroupUrl` varchar(1000) NULL");
      await runIgnoring(db, "ALTER TABLE `belly_reset_settings` ADD COLUMN `kickstartDeadline` varchar(16) NULL");
      for (const col of [
        "ADD COLUMN `paidAt` timestamp NULL",
        "ADD COLUMN `stripeSessionId` varchar(255) NULL",
        "ADD COLUMN `referralCode` varchar(24) NULL",
        "ADD COLUMN `referredByCode` varchar(24) NULL",
        "ADD COLUMN `scoreDay0Json` text NULL",
        "ADD COLUMN `scoreDay1Json` text NULL",
        "ADD COLUMN `scoreDay5Json` text NULL",
        "ADD COLUMN `rewardEarnedAt` timestamp NULL",
        "ADD COLUMN `rewardChoice` varchar(40) NULL",
        "ADD COLUMN `kickstartToken` varchar(64) NULL",
        "ADD COLUMN `kickstartUsedAt` timestamp NULL",
      ]) {
        await runIgnoring(db, `ALTER TABLE \`belly_reset_signups\` ${col}`);
      }
      await runIgnoring(db, "ALTER TABLE `belly_reset_ramp_signups` ADD COLUMN `source` varchar(24) NOT NULL DEFAULT 'free'");
      await runIgnoring(db, "ALTER TABLE `belly_reset_ramp_signups` ADD COLUMN `rampStartedAt` timestamp NULL");

      await db.execute(sql`
        INSERT IGNORE INTO belly_reset_settings (id, startDate, rampStartDate, rampEndDate, remarketingEnabled, kickstartDeadline)
        VALUES (1, ${BELLY_RESET_DEFAULT_START}, ${RAMP_DEFAULT_START}, ${RAMP_DEFAULT_END}, false, ${KICKSTART_DEFAULT_DEADLINE})
      `);
      await db.execute(sql`
        UPDATE belly_reset_settings
        SET startDate = ${BELLY_RESET_DEFAULT_START}
        WHERE id = 1 AND startDate = ${BELLY_RESET_OLD_DEFAULT_START}
      `);
      await db.execute(sql`
        UPDATE belly_reset_settings
        SET rampStartDate = COALESCE(rampStartDate, ${RAMP_DEFAULT_START}),
            rampEndDate = COALESCE(rampEndDate, ${RAMP_DEFAULT_END}),
            kickstartDeadline = COALESCE(kickstartDeadline, ${KICKSTART_DEFAULT_DEADLINE})
        WHERE id = 1
      `);

      for (const email of REMARKETING_EMAIL_DEFAULTS) {
        await db.execute(sql`
          INSERT IGNORE INTO belly_reset_remarketing_emails
            (emailKey, step, subject, preview, body, ctaLabel, ctaKind, secondaryCtaLabel, secondaryCtaKind)
          VALUES (
            ${email.emailKey}, ${email.step}, ${email.subject}, ${email.preview}, ${email.body},
            ${email.ctaLabel}, ${email.ctaKind}, ${email.secondaryCtaLabel}, ${email.secondaryCtaKind}
          )
        `);
      }

      // Upgrade only rows that still match the previous seeded default. Admin edits stay.
      for (const email of REMARKETING_EMAIL_DEFAULTS) {
        const previous = REMARKETING_EMAIL_PREVIOUS_DEFAULTS.find((row) => row.emailKey === email.emailKey);
        if (!previous) continue;
        if (
          previous.subject === email.subject &&
          previous.preview === email.preview &&
          previous.body === email.body &&
          previous.ctaLabel === email.ctaLabel &&
          previous.secondaryCtaLabel === email.secondaryCtaLabel
        ) {
          continue;
        }
        await db.execute(sql`
          UPDATE belly_reset_remarketing_emails
          SET subject = ${email.subject},
              preview = ${email.preview},
              body = ${email.body},
              ctaLabel = ${email.ctaLabel},
              secondaryCtaLabel = ${email.secondaryCtaLabel}
          WHERE emailKey = ${email.emailKey}
            AND subject = ${previous.subject}
            AND preview = ${previous.preview}
            AND body = ${previous.body}
            AND ctaLabel = ${previous.ctaLabel}
            AND (
              (secondaryCtaLabel IS NULL AND ${previous.secondaryCtaLabel} IS NULL)
              OR secondaryCtaLabel = ${previous.secondaryCtaLabel}
            )
        `);
      }

      for (const goal of DEFAULT_RAMP_GOALS) {
        await db.execute(sql`
          INSERT IGNORE INTO belly_reset_ramp_goals (dayIndex, subject, body, weekChallenge)
          VALUES (${goal.dayIndex}, ${goal.subject}, ${goal.body}, ${goal.weekChallenge})
        `);
        await db.execute(sql`
          UPDATE belly_reset_ramp_goals
          SET subject = ${goal.subject}, body = ${goal.body}, weekChallenge = ${goal.weekChallenge}
          WHERE dayIndex = ${goal.dayIndex}
            AND (
              subject LIKE ${"%[PLACEHOLDER%"}
              OR body LIKE ${"%[PLACEHOLDER%"}
              OR weekChallenge LIKE ${"%[PLACEHOLDER%"}
              OR subject LIKE ${"%PLACEHOLDER%"}
              OR body LIKE ${"%PLACEHOLDER%"}
              OR weekChallenge LIKE ${"%PLACEHOLDER%"}
            )
        `);
      }
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  await ready;
}
