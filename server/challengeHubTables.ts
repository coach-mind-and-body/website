import {
  boolean,
  date,
  int,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

export const challengeHubSettings = mysqlTable("challenge_hub_settings", {
  id: int("id").primaryKey(),
  facebookGroupUrl: varchar("facebookGroupUrl", { length: 500 }),
  dailyReminderEnabled: boolean("dailyReminderEnabled").notNull().default(false),
  dailyReminderTime: varchar("dailyReminderTime", { length: 5 }).notNull().default("08:00"),
  liveEventEnabled: boolean("liveEventEnabled").notNull().default(false),
  coachPostEnabled: boolean("coachPostEnabled").notNull().default(false),
  scheduledPushEnabled: boolean("scheduledPushEnabled").notNull().default(false),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const bellyResetDayContent = mysqlTable("belly_reset_day_content", {
  dayNumber: int("dayNumber").primaryKey(),
  myth: varchar("myth", { length: 255 }).notNull(),
  truth: varchar("truth", { length: 255 }).notNull(),
  practice: varchar("practice", { length: 255 }).notNull(),
  fuel: text("fuel").notNull(),
  move: text("move").notNull(),
  reset: text("reset").notNull(),
  videoUrl: varchar("videoUrl", { length: 1000 }),
  action: text("action"),
  liveTime: varchar("liveTime", { length: 120 }),
  liveUrl: varchar("liveUrl", { length: 1000 }),
});

export const challengeGroups = mysqlTable("challenge_groups", {
  id: int("id").autoincrement().primaryKey(),
  slug: varchar("slug", { length: 80 }).notNull(),
  title: varchar("title", { length: 160 }).notNull(),
  kind: varchar("kind", { length: 24 }).notNull(),
  description: text("description"),
  startDate: date("startDate", { mode: "string" }),
  endDate: date("endDate", { mode: "string" }),
  dailyGoal: varchar("dailyGoal", { length: 255 }),
  joinOpen: boolean("joinOpen").notNull().default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const challengeGroupMembers = mysqlTable("challenge_group_members", {
  id: int("id").autoincrement().primaryKey(),
  groupId: int("groupId").notNull(),
  userId: int("userId"),
  email: varchar("email", { length: 320 }).notNull(),
  joinedAt: timestamp("joinedAt").defaultNow().notNull(),
});

export const challengePosts = mysqlTable("challenge_posts", {
  id: int("id").autoincrement().primaryKey(),
  groupId: int("groupId").notNull(),
  userId: int("userId").notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  displayName: varchar("displayName", { length: 80 }).notNull(),
  body: text("body").notNull(),
  photoUrl: varchar("photoUrl", { length: 1000 }),
  pinned: boolean("pinned").notNull().default(false),
  hidden: boolean("hidden").notNull().default(false),
  deleted: boolean("deleted").notNull().default(false),
  coachPost: boolean("coachPost").notNull().default(false),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const challengePostLikes = mysqlTable("challenge_post_likes", {
  id: int("id").autoincrement().primaryKey(),
  postId: int("postId").notNull(),
  userId: int("userId").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const challengePostComments = mysqlTable("challenge_post_comments", {
  id: int("id").autoincrement().primaryKey(),
  postId: int("postId").notNull(),
  userId: int("userId").notNull(),
  displayName: varchar("displayName", { length: 80 }).notNull(),
  body: text("body").notNull(),
  hidden: boolean("hidden").notNull().default(false),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const challengePostReports = mysqlTable("challenge_post_reports", {
  id: int("id").autoincrement().primaryKey(),
  postId: int("postId").notNull(),
  userId: int("userId").notNull(),
  reason: varchar("reason", { length: 280 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const challengeGroupCheckins = mysqlTable("challenge_group_checkins", {
  id: int("id").autoincrement().primaryKey(),
  groupId: int("groupId").notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  dayDate: date("dayDate", { mode: "string" }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const challengeHubPushJobs = mysqlTable("challenge_hub_push_jobs", {
  id: int("id").autoincrement().primaryKey(),
  title: varchar("title", { length: 160 }).notNull(),
  body: varchar("body", { length: 280 }).notNull(),
  audience: varchar("audience", { length: 40 }).notNull(),
  groupId: int("groupId"),
  sendAt: timestamp("sendAt"),
  status: varchar("status", { length: 24 }).notNull().default("draft"),
  sentCount: int("sentCount").notNull().default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
