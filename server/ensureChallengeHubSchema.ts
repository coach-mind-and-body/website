import { sql } from "drizzle-orm";
import { DEFAULT_DAY_CONTENT } from "@shared/challengeHub";
import type { getDb } from "./db";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

function isAlreadyApplied(err: unknown): boolean {
  const text = String((err as { code?: string })?.code ?? "") + String(err) + String((err as { cause?: unknown })?.cause ?? "");
  return (
    text.includes("ER_DUP_FIELDNAME") ||
    text.includes("Duplicate column") ||
    text.includes("1060") ||
    text.includes("ER_DUP_KEYNAME") ||
    text.includes("Duplicate key")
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

const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS \`challenge_hub_settings\` (
    \`id\` int NOT NULL,
    \`facebookGroupUrl\` varchar(500) NULL,
    \`dailyReminderEnabled\` boolean NOT NULL DEFAULT false,
    \`dailyReminderTime\` varchar(5) NOT NULL DEFAULT '08:00',
    \`liveEventEnabled\` boolean NOT NULL DEFAULT false,
    \`coachPostEnabled\` boolean NOT NULL DEFAULT false,
    \`scheduledPushEnabled\` boolean NOT NULL DEFAULT false,
    \`updatedAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`)
  )`,
  `CREATE TABLE IF NOT EXISTS \`belly_reset_day_content\` (
    \`dayNumber\` int NOT NULL,
    \`myth\` varchar(255) NOT NULL,
    \`truth\` varchar(255) NOT NULL,
    \`practice\` varchar(255) NOT NULL,
    \`fuel\` text NOT NULL,
    \`move\` text NOT NULL,
    \`reset\` text NOT NULL,
    \`videoUrl\` varchar(1000) NULL,
    \`action\` text NULL,
    \`liveTime\` varchar(120) NULL,
    \`liveUrl\` varchar(1000) NULL,
    PRIMARY KEY (\`dayNumber\`)
  )`,
  `CREATE TABLE IF NOT EXISTS \`challenge_groups\` (
    \`id\` int AUTO_INCREMENT NOT NULL,
    \`slug\` varchar(80) NOT NULL,
    \`title\` varchar(160) NOT NULL,
    \`kind\` varchar(24) NOT NULL,
    \`description\` text NULL,
    \`startDate\` date NULL,
    \`endDate\` date NULL,
    \`dailyGoal\` varchar(255) NULL,
    \`joinOpen\` boolean NOT NULL DEFAULT true,
    \`createdAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`challenge_groups_slug\` (\`slug\`)
  )`,
  `CREATE TABLE IF NOT EXISTS \`challenge_group_members\` (
    \`id\` int AUTO_INCREMENT NOT NULL,
    \`groupId\` int NOT NULL,
    \`userId\` int NULL,
    \`email\` varchar(320) NOT NULL,
    \`joinedAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`challenge_group_members_email\` (\`groupId\`, \`email\`)
  )`,
  `CREATE TABLE IF NOT EXISTS \`challenge_posts\` (
    \`id\` int AUTO_INCREMENT NOT NULL,
    \`groupId\` int NOT NULL,
    \`userId\` int NOT NULL,
    \`email\` varchar(320) NOT NULL,
    \`displayName\` varchar(80) NOT NULL,
    \`body\` text NOT NULL,
    \`photoUrl\` varchar(1000) NULL,
    \`pinned\` boolean NOT NULL DEFAULT false,
    \`hidden\` boolean NOT NULL DEFAULT false,
    \`deleted\` boolean NOT NULL DEFAULT false,
    \`coachPost\` boolean NOT NULL DEFAULT false,
    \`createdAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`)
  )`,
  `CREATE TABLE IF NOT EXISTS \`challenge_post_likes\` (
    \`id\` int AUTO_INCREMENT NOT NULL,
    \`postId\` int NOT NULL,
    \`userId\` int NOT NULL,
    \`createdAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`challenge_post_likes_user\` (\`postId\`, \`userId\`)
  )`,
  `CREATE TABLE IF NOT EXISTS \`challenge_post_comments\` (
    \`id\` int AUTO_INCREMENT NOT NULL,
    \`postId\` int NOT NULL,
    \`userId\` int NOT NULL,
    \`displayName\` varchar(80) NOT NULL,
    \`body\` text NOT NULL,
    \`hidden\` boolean NOT NULL DEFAULT false,
    \`createdAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`)
  )`,
  `CREATE TABLE IF NOT EXISTS \`challenge_post_reports\` (
    \`id\` int AUTO_INCREMENT NOT NULL,
    \`postId\` int NOT NULL,
    \`userId\` int NOT NULL,
    \`reason\` varchar(280) NOT NULL,
    \`createdAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`)
  )`,
  `CREATE TABLE IF NOT EXISTS \`challenge_group_checkins\` (
    \`id\` int AUTO_INCREMENT NOT NULL,
    \`groupId\` int NOT NULL,
    \`email\` varchar(320) NOT NULL,
    \`dayDate\` date NOT NULL,
    \`createdAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`challenge_group_checkins_day\` (\`groupId\`, \`email\`, \`dayDate\`)
  )`,
  `CREATE TABLE IF NOT EXISTS \`challenge_hub_push_jobs\` (
    \`id\` int AUTO_INCREMENT NOT NULL,
    \`title\` varchar(160) NOT NULL,
    \`body\` varchar(280) NOT NULL,
    \`audience\` varchar(40) NOT NULL,
    \`groupId\` int NULL,
    \`sendAt\` timestamp NULL,
    \`status\` varchar(24) NOT NULL DEFAULT 'draft',
    \`sentCount\` int NOT NULL DEFAULT 0,
    \`createdAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`)
  )`,
  `CREATE TABLE IF NOT EXISTS \`challenge_hub_push_runs\` (
    \`id\` int AUTO_INCREMENT NOT NULL,
    \`runKey\` varchar(80) NOT NULL,
    \`sentCount\` int NOT NULL DEFAULT 0,
    \`createdAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`challenge_hub_push_runs_key\` (\`runKey\`)
  )`,
];

let ready: Promise<void> | null = null;

/** Idempotent challenge hub tables. Push stays off. Safe on every boot. */
export async function ensureChallengeHubSchema(db: Db): Promise<void> {
  if (!ready) {
    ready = (async () => {
      for (const statement of STATEMENTS) {
        await db.execute(sql.raw(statement));
      }
      await runIgnoring(db, "ALTER TABLE `belly_reset_giveaway_draws` ADD COLUMN `announcedAt` timestamp NULL");
      await db.execute(sql`
        INSERT IGNORE INTO challenge_hub_settings
          (id, facebookGroupUrl, dailyReminderEnabled, dailyReminderTime, liveEventEnabled, coachPostEnabled, scheduledPushEnabled)
        VALUES (1, NULL, false, '08:00', false, false, false)
      `);
      for (const day of DEFAULT_DAY_CONTENT) {
        await db.execute(sql`
          INSERT IGNORE INTO belly_reset_day_content
            (dayNumber, myth, truth, practice, fuel, move, \`reset\`, videoUrl, action, liveTime, liveUrl)
          VALUES (
            ${day.dayNumber}, ${day.myth}, ${day.truth}, ${day.practice},
            ${day.fuel}, ${day.move}, ${day.reset}, ${day.videoUrl || null},
            ${day.action}, ${day.liveTime}, ${day.liveUrl || null}
          )
        `);
      }
      const seeds = [
        ["ramp-week-1", "Ramp-up week 1 · Water", "ramp", "Get your water up this week.", "2027-01-04", "2027-01-10", "Drink your water today."],
        ["ramp-week-2", "Ramp-up week 2 · Movement", "ramp", "Easy movement this week.", "2027-01-11", "2027-01-17", "Move for a few easy minutes today."],
        ["belly-reset-cohort", "5-Day Belly Reset", "challenge", "Daily myth, Daily 3, and the group feed.", "2027-01-18", "2027-01-22", "Do today's Daily 3 and share what you noticed."],
      ] as const;
      for (const [slug, title, kind, description, startDate, endDate, dailyGoal] of seeds) {
        await db.execute(sql`
          INSERT IGNORE INTO challenge_groups (slug, title, kind, description, startDate, endDate, dailyGoal, joinOpen)
          VALUES (${slug}, ${title}, ${kind}, ${description}, ${startDate}, ${endDate}, ${dailyGoal}, true)
        `);
      }
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  await ready;
}
