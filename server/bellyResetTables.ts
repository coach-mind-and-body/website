import {
  boolean,
  date,
  int,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

/** Boot-created tables. Kept out of drizzle/schema.ts to avoid shared-schema merge conflicts. */
export const bellyResetSettings = mysqlTable("belly_reset_settings", {
  id: int("id").primaryKey(),
  startDate: date("startDate", { mode: "string" }).notNull(),
  rampStartDate: date("rampStartDate", { mode: "string" }),
  rampEndDate: date("rampEndDate", { mode: "string" }),
  remarketingEnabled: boolean("remarketingEnabled").notNull().default(false),
  appDownloadUrl: varchar("appDownloadUrl", { length: 1000 }),
  facebookGroupUrl: varchar("facebookGroupUrl", { length: 1000 }),
  kickstartDeadline: varchar("kickstartDeadline", { length: 16 }),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const bellyResetSignups = mysqlTable("belly_reset_signups", {
  id: int("id").autoincrement().primaryKey(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  firstName: varchar("firstName", { length: 120 }),
  bellyType: varchar("bellyType", { length: 40 }),
  tagsJson: text("tagsJson"),
  checkinsJson: text("checkinsJson"),
  scoreDay1: int("scoreDay1"),
  scoreDay5: int("scoreDay5"),
  claimToken: varchar("claimToken", { length: 64 }).notNull(),
  paidAt: timestamp("paidAt"),
  stripeSessionId: varchar("stripeSessionId", { length: 255 }),
  referralCode: varchar("referralCode", { length: 24 }),
  referredByCode: varchar("referredByCode", { length: 24 }),
  scoreDay0Json: text("scoreDay0Json"),
  scoreDay1Json: text("scoreDay1Json"),
  scoreDay5Json: text("scoreDay5Json"),
  rewardEarnedAt: timestamp("rewardEarnedAt"),
  rewardChoice: varchar("rewardChoice", { length: 40 }),
  kickstartToken: varchar("kickstartToken", { length: 64 }),
  kickstartUsedAt: timestamp("kickstartUsedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const bellyResetEmailSends = mysqlTable("belly_reset_email_sends", {
  id: int("id").autoincrement().primaryKey(),
  signupId: int("signupId").notNull(),
  step: int("step").notNull(),
  sentAt: timestamp("sentAt").defaultNow().notNull(),
});

export const bellyResetPendingCheckouts = mysqlTable("belly_reset_pending_checkouts", {
  id: int("id").autoincrement().primaryKey(),
  email: varchar("email", { length: 320 }).notNull(),
  firstName: varchar("firstName", { length: 120 }),
  bellyType: varchar("bellyType", { length: 40 }),
  referredByCode: varchar("referredByCode", { length: 24 }),
  stripeSessionId: varchar("stripeSessionId", { length: 255 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const bellyResetRampSignups = mysqlTable("belly_reset_ramp_signups", {
  id: int("id").autoincrement().primaryKey(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  firstName: varchar("firstName", { length: 120 }),
  bellyType: varchar("bellyType", { length: 40 }),
  source: varchar("source", { length: 24 }).notNull().default("free"),
  rampStartedAt: timestamp("rampStartedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const bellyResetRampGoals = mysqlTable("belly_reset_ramp_goals", {
  dayIndex: int("dayIndex").primaryKey(),
  subject: varchar("subject", { length: 255 }).notNull(),
  body: text("body").notNull(),
  weekChallenge: text("weekChallenge"),
});

export const bellyResetRampSends = mysqlTable("belly_reset_ramp_sends", {
  id: int("id").autoincrement().primaryKey(),
  signupId: int("signupId").notNull(),
  dayIndex: int("dayIndex").notNull(),
  sentAt: timestamp("sentAt").defaultNow().notNull(),
});

export const bellyResetGiveawayEntries = mysqlTable("belly_reset_giveaway_entries", {
  id: int("id").autoincrement().primaryKey(),
  dayDate: date("dayDate", { mode: "string" }).notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  posted: text("posted").notNull(),
  link: varchar("link", { length: 1000 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const bellyResetGiveawayDraws = mysqlTable("belly_reset_giveaway_draws", {
  id: int("id").autoincrement().primaryKey(),
  dayDate: date("dayDate", { mode: "string" }).notNull(),
  winnerEntryId: int("winnerEntryId").notNull(),
  winnerName: varchar("winnerName", { length: 120 }).notNull(),
  winnerEmail: varchar("winnerEmail", { length: 320 }).notNull(),
  drawnAt: timestamp("drawnAt").defaultNow().notNull(),
  announcedAt: timestamp("announcedAt"),
});

export const bellyResetRemarketingSends = mysqlTable("belly_reset_remarketing_sends", {
  id: int("id").autoincrement().primaryKey(),
  email: varchar("email", { length: 320 }).notNull(),
  step: int("step").notNull(),
  sentAt: timestamp("sentAt").defaultNow().notNull(),
});

export const bellyResetRemarketingEmails = mysqlTable("belly_reset_remarketing_emails", {
  emailKey: varchar("emailKey", { length: 40 }).primaryKey(),
  step: int("step").notNull(),
  subject: varchar("subject", { length: 255 }).notNull(),
  preview: varchar("preview", { length: 255 }).notNull(),
  body: text("body").notNull(),
  ctaLabel: varchar("ctaLabel", { length: 255 }).notNull(),
  ctaKind: varchar("ctaKind", { length: 24 }).notNull(),
  secondaryCtaLabel: varchar("secondaryCtaLabel", { length: 255 }),
  secondaryCtaKind: varchar("secondaryCtaKind", { length: 24 }),
  editedAt: timestamp("editedAt"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const bellyResetChristmasKickstart = mysqlTable("belly_reset_christmas_kickstart", {
  id: int("id").autoincrement().primaryKey(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  token: varchar("token", { length: 64 }).notNull().unique(),
  usedAt: timestamp("usedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
