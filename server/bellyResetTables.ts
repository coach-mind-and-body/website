import {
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
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const bellyResetEmailSends = mysqlTable("belly_reset_email_sends", {
  id: int("id").autoincrement().primaryKey(),
  signupId: int("signupId").notNull(),
  step: int("step").notNull(),
  sentAt: timestamp("sentAt").defaultNow().notNull(),
});
