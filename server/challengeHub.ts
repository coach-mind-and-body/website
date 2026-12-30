import { and, desc, eq, inArray } from "drizzle-orm";
import {
  addDaysYmd,
  bellyResetEndDate,
  emptyCheckins,
  parseCheckins,
  parseScorecard,
  personalRampDayIndex,
  rampDayIndex,
  type BellyResetCheckins,
  type Daily3Key,
  type Scorecard,
} from "@shared/bellyReset";
import {
  DEFAULT_DAY_CONTENT,
  DEFAULT_PUSH_SETTINGS,
  applyDaily3Toggle,
  assertCleanText,
  canPostToGroup,
  canSeeGroupFeed,
  canSeePost,
  checkoutLink,
  daily3Unlocked,
  displayMemberName,
  facebookGroupVisible,
  giveawayAlreadyEntered,
  formatKickstartDeadlineLabel,
  hubScreen,
  joinMyths,
  kickstartLink,
  memberCopy,
  programOffer,
  PROGRAM_DISPLAY_NAME,
  memberFallbacks,
  referralLink,
  scorecardBeforeAfter,
  type DayContent,
  type PushSettings,
} from "@shared/challengeHub";
import { calendarDateStr, todayMountainDateStr } from "../lib/mountainTime";
import { habitNotificationPrefs, users } from "../drizzle/schema";
import {
  countPaidReferrals,
  getBellyResetEnrollmentStatus,
  getBellyResetSettings,
  isKickstartOfferEnded,
  resolveKickstartOffer,
  listGiveawayDraws,
  listGiveawayEntries,
  listRampGoals,
  saveBellyResetCheckins,
} from "./bellyReset";
import { bellyResetChristmasKickstart, bellyResetGiveawayDraws, bellyResetGiveawayEntries, bellyResetRampSignups, bellyResetSignups } from "./bellyResetTables";
import { BELLY_RESET_PRICE_USD, RECLAIM_KICKSTART_PRICE, RECLAIM_LIST_PRICE } from "@shared/programPricing";
import { isKickstartEligible } from "./kickstartEligibility";
import { formatBellyResetRange } from "@shared/bellyReset";
import {
  bellyResetDayContent,
  challengeGroupCheckins,
  challengeGroupMembers,
  challengeGroups,
  challengeHubPushJobs,
  challengeHubSettings,
  challengePostComments,
  challengePostLikes,
  challengePostReports,
  challengePosts,
} from "./challengeHubTables";
import { getDb } from "./db";
import { ensureBellyResetSchema } from "./ensureBellyResetSchema";
import { ensureChallengeHubSchema } from "./ensureChallengeHubSchema";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

function normEmail(email: string) {
  return email.toLowerCase().trim();
}

async function readyDb(): Promise<Db | null> {
  const db = await getDb();
  if (!db) return null;
  await ensureBellyResetSchema(db);
  await ensureChallengeHubSchema(db);
  return db;
}

export async function getHubSettings(db?: Db | null) {
  const conn = db ?? (await readyDb());
  if (!conn) {
    return { facebookGroupUrl: null as string | null, ...DEFAULT_PUSH_SETTINGS };
  }
  const [row] = await conn.select().from(challengeHubSettings).where(eq(challengeHubSettings.id, 1)).limit(1);
  return {
    facebookGroupUrl: row?.facebookGroupUrl ?? null,
    dailyReminderEnabled: !!row?.dailyReminderEnabled,
    dailyReminderTime: row?.dailyReminderTime || "08:00",
    liveEventEnabled: !!row?.liveEventEnabled,
    coachPostEnabled: !!row?.coachPostEnabled,
    scheduledPushEnabled: !!row?.scheduledPushEnabled,
  };
}

export async function saveHubSettings(patch: Partial<PushSettings> & { facebookGroupUrl?: string | null }) {
  const db = await readyDb();
  if (!db) throw new Error("Database unavailable");
  const current = await getHubSettings(db);
  const next = {
    facebookGroupUrl:
      patch.facebookGroupUrl === undefined ? current.facebookGroupUrl : patch.facebookGroupUrl?.trim() || null,
    dailyReminderEnabled: patch.dailyReminderEnabled ?? current.dailyReminderEnabled,
    dailyReminderTime: patch.dailyReminderTime ?? current.dailyReminderTime,
    liveEventEnabled: patch.liveEventEnabled ?? current.liveEventEnabled,
    coachPostEnabled: patch.coachPostEnabled ?? current.coachPostEnabled,
    scheduledPushEnabled: patch.scheduledPushEnabled ?? current.scheduledPushEnabled,
  };
  await db
    .insert(challengeHubSettings)
    .values({ id: 1, ...next })
    .onDuplicateKeyUpdate({ set: next });
  return getHubSettings(db);
}

export async function listDayContent(): Promise<DayContent[]> {
  const db = await readyDb();
  if (!db) return DEFAULT_DAY_CONTENT;
  const rows = await db.select().from(bellyResetDayContent);
  return DEFAULT_DAY_CONTENT.map((fallback) => {
    const row = rows.find((item) => item.dayNumber === fallback.dayNumber);
    if (!row) return fallback;
    return {
      dayNumber: row.dayNumber,
      myth: row.myth,
      truth: row.truth,
      practice: row.practice,
      fuel: row.fuel,
      move: row.move,
      reset: row.reset,
      videoUrl: row.videoUrl ?? "",
      action: row.action ?? fallback.action,
      liveTime: row.liveTime ?? fallback.liveTime,
      liveUrl: row.liveUrl ?? "",
    };
  });
}

export async function saveDayContent(day: DayContent) {
  const db = await readyDb();
  if (!db) throw new Error("Database unavailable");
  if (day.dayNumber < 1 || day.dayNumber > 5) throw new Error("Day must be 1 to 5");
  await db
    .insert(bellyResetDayContent)
    .values({
      dayNumber: day.dayNumber,
      myth: day.myth,
      truth: day.truth,
      practice: day.practice,
      fuel: day.fuel,
      move: day.move,
      reset: day.reset,
      videoUrl: day.videoUrl || null,
      action: day.action,
      liveTime: day.liveTime,
      liveUrl: day.liveUrl || null,
    })
    .onDuplicateKeyUpdate({
      set: {
        myth: day.myth,
        truth: day.truth,
        practice: day.practice,
        fuel: day.fuel,
        move: day.move,
        reset: day.reset,
        videoUrl: day.videoUrl || null,
        action: day.action,
        liveTime: day.liveTime,
        liveUrl: day.liveUrl || null,
      },
    });
  return listDayContent();
}

async function userByEmail(db: Db, email: string) {
  const [row] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return row ?? null;
}

async function ensureMember(db: Db, groupId: number, email: string, userId?: number | null) {
  const clean = normEmail(email);
  const [existing] = await db
    .select()
    .from(challengeGroupMembers)
    .where(and(eq(challengeGroupMembers.groupId, groupId), eq(challengeGroupMembers.email, clean)))
    .limit(1);
  if (existing) return existing;
  await db.insert(challengeGroupMembers).values({ groupId, email: clean, userId: userId ?? null });
  const [row] = await db
    .select()
    .from(challengeGroupMembers)
    .where(and(eq(challengeGroupMembers.groupId, groupId), eq(challengeGroupMembers.email, clean)))
    .limit(1);
  return row!;
}

async function groupBySlug(db: Db, slug: string) {
  const [row] = await db.select().from(challengeGroups).where(eq(challengeGroups.slug, slug)).limit(1);
  return row ?? null;
}

export async function syncAutomaticMembership(opts: { email: string; userId?: number | null; paid: boolean; ramp: boolean }) {
  const db = await readyDb();
  if (!db) return;
  const email = normEmail(opts.email);
  if (opts.ramp || opts.paid) {
    const week1 = await groupBySlug(db, "ramp-week-1");
    const week2 = await groupBySlug(db, "ramp-week-2");
    if (week1) await ensureMember(db, week1.id, email, opts.userId);
    if (week2) await ensureMember(db, week2.id, email, opts.userId);
  }
  if (opts.paid) {
    const cohort = await groupBySlug(db, "belly-reset-cohort");
    if (cohort) await ensureMember(db, cohort.id, email, opts.userId);
  }
}

async function membership(db: Db, groupId: number, email: string, isAdmin: boolean) {
  if (isAdmin) return true;
  const [row] = await db
    .select({ id: challengeGroupMembers.id })
    .from(challengeGroupMembers)
    .where(and(eq(challengeGroupMembers.groupId, groupId), eq(challengeGroupMembers.email, normEmail(email))))
    .limit(1);
  return !!row;
}

export async function listGroupsForMember(opts: { email: string; isAdmin: boolean }) {
  const db = await readyDb();
  if (!db) return [];
  const groups = await db.select().from(challengeGroups).orderBy(challengeGroups.id);
  if (opts.isAdmin) {
    return groups.map((group) => ({ ...group, joined: true }));
  }
  const email = normEmail(opts.email);
  const mine = await db.select().from(challengeGroupMembers).where(eq(challengeGroupMembers.email, email));
  const joined = new Set(mine.map((row) => row.groupId));
  return groups
    .filter((group) => joined.has(group.id) || group.joinOpen)
    .map((group) => ({ ...group, joined: joined.has(group.id) }));
}

export async function joinGroup(opts: { groupId: number; email: string; userId: number }) {
  const db = await readyDb();
  if (!db) throw new Error("Database unavailable");
  const [group] = await db.select().from(challengeGroups).where(eq(challengeGroups.id, opts.groupId)).limit(1);
  if (!group) throw new Error("Group not found");
  if (!group.joinOpen) throw new Error("This group is closed.");
  await ensureMember(db, group.id, opts.email, opts.userId);
  return { success: true as const };
}

export async function checkOffGroupDay(opts: { groupId: number; email: string; dayDate?: string }) {
  const db = await readyDb();
  if (!db) throw new Error("Database unavailable");
  const email = normEmail(opts.email);
  if (!(await membership(db, opts.groupId, email, false))) throw new Error("Join this group, then check off today’s promise.");
  const dayDate = opts.dayDate && /^\d{4}-\d{2}-\d{2}$/.test(opts.dayDate) ? opts.dayDate : todayMountainDateStr();
  try {
    await db.insert(challengeGroupCheckins).values({ groupId: opts.groupId, email, dayDate });
  } catch (err) {
    const text = String(err);
    if (!text.includes("Duplicate") && !text.includes("ER_DUP_ENTRY")) throw err;
  }
  return { success: true as const, dayDate };
}

export async function groupProgress(groupId: number, email: string) {
  const db = await readyDb();
  if (!db) return [];
  return db
    .select()
    .from(challengeGroupCheckins)
    .where(and(eq(challengeGroupCheckins.groupId, groupId), eq(challengeGroupCheckins.email, normEmail(email))));
}

/** One giveaway entry per member per Mountain day. Reuses PR #80's giveaway table. */
export async function enterGiveawayOnce(opts: { name: string; email: string; posted: string; dayDate?: string }) {
  const db = await readyDb();
  if (!db) throw new Error("Database unavailable");
  const dayDate = opts.dayDate && /^\d{4}-\d{2}-\d{2}$/.test(opts.dayDate) ? opts.dayDate : todayMountainDateStr();
  const email = normEmail(opts.email);
  const existing = await listGiveawayEntries(dayDate);
  if (giveawayAlreadyEntered(existing.map((row) => row.email), email)) {
    return { created: false as const, dayDate };
  }
  await db.insert(bellyResetGiveawayEntries).values({
    dayDate,
    name: opts.name.trim() || "Member",
    email,
    posted: opts.posted.trim().slice(0, 2000),
    link: null,
  });
  return { created: true as const, dayDate };
}

export async function createPost(opts: {
  groupId: number;
  userId: number;
  email: string;
  name: string | null;
  firstName?: string | null;
  body: string;
  photoUrl?: string | null;
  isAdmin: boolean;
}) {
  const db = await readyDb();
  if (!db) throw new Error("Database unavailable");
  const isMember = await membership(db, opts.groupId, opts.email, false);
  if (!canPostToGroup({ isAdmin: opts.isAdmin, isMember })) {
    throw new Error("Come on in first, then share with the group.");
  }
  const body = assertCleanText(opts.body);
  const displayName = opts.isAdmin ? "Lee Anne & Sara" : displayMemberName(opts.name, opts.firstName);
  await db.insert(challengePosts).values({
    groupId: opts.groupId,
    userId: opts.userId,
    email: normEmail(opts.email),
    displayName,
    body,
    photoUrl: opts.photoUrl?.trim() || null,
    coachPost: opts.isAdmin,
  });
  const giveaway = await enterGiveawayOnce({
    name: displayName,
    email: opts.email,
    posted: body,
  });
  if (opts.isAdmin) {
    const settings = await getHubSettings(db);
    if (settings.coachPostEnabled) {
      const { notifyChallengeAudience } = await import("./challengeHubPush");
      await notifyChallengeAudience({
        title: "A note from Lee Anne and Sara",
        body: body.slice(0, 120),
        audience: "group",
        groupId: opts.groupId,
      });
    }
  }
  return { success: true as const, giveawayCreated: giveaway.created };
}

export async function listFeed(opts: { groupId: number; email: string; userId: number; isAdmin: boolean }) {
  const db = await readyDb();
  if (!db) return [];
  const isMember = await membership(db, opts.groupId, opts.email, false);
  if (!canSeeGroupFeed({ isAdmin: opts.isAdmin, isMember })) {
    throw new Error("Join this group to see what everyone is sharing.");
  }
  const posts = await db
    .select()
    .from(challengePosts)
    .where(eq(challengePosts.groupId, opts.groupId))
    .orderBy(desc(challengePosts.pinned), desc(challengePosts.createdAt));
  const visible = posts.filter((post) =>
    canSeePost({
      isAdmin: opts.isAdmin,
      isMember: isMember || opts.isAdmin,
      hidden: !!post.hidden,
      deleted: !!post.deleted,
    })
  );
  const ids = visible.map((post) => post.id);
  const likes = ids.length ? await db.select().from(challengePostLikes).where(inArray(challengePostLikes.postId, ids)) : [];
  const comments = ids.length
    ? await db.select().from(challengePostComments).where(inArray(challengePostComments.postId, ids))
    : [];
  return visible.map((post) => ({
    id: post.id,
    groupId: post.groupId,
    displayName: post.displayName,
    body: post.body,
    photoUrl: post.photoUrl,
    pinned: !!post.pinned,
    hidden: !!post.hidden,
    coachPost: !!post.coachPost,
    createdAt: post.createdAt,
    likeCount: likes.filter((like) => like.postId === post.id).length,
    likedByMe: likes.some((like) => like.postId === post.id && like.userId === opts.userId),
    comments: comments
      .filter((comment) => comment.postId === post.id && (opts.isAdmin || !comment.hidden))
      .map((comment) => ({
        id: comment.id,
        displayName: comment.displayName,
        body: comment.body,
        createdAt: comment.createdAt,
      })),
  }));
}

async function postForMember(db: Db, postId: number, email: string, isAdmin: boolean) {
  const [post] = await db.select().from(challengePosts).where(eq(challengePosts.id, postId)).limit(1);
  if (!post || post.deleted) throw new Error("Post not found");
  const isMember = await membership(db, post.groupId, email, false);
  if (!canSeePost({ isAdmin, isMember, hidden: !!post.hidden, deleted: !!post.deleted })) {
    throw new Error("Post not found");
  }
  return post;
}

export async function toggleLike(opts: { postId: number; userId: number; email: string; isAdmin: boolean }) {
  const db = await readyDb();
  if (!db) throw new Error("Database unavailable");
  await postForMember(db, opts.postId, opts.email, opts.isAdmin);
  const [existing] = await db
    .select()
    .from(challengePostLikes)
    .where(and(eq(challengePostLikes.postId, opts.postId), eq(challengePostLikes.userId, opts.userId)))
    .limit(1);
  if (existing) {
    await db.delete(challengePostLikes).where(eq(challengePostLikes.id, existing.id));
    return { liked: false as const };
  }
  await db.insert(challengePostLikes).values({ postId: opts.postId, userId: opts.userId });
  return { liked: true as const };
}

export async function addComment(opts: {
  postId: number;
  userId: number;
  email: string;
  name: string | null;
  body: string;
  isAdmin: boolean;
}) {
  const db = await readyDb();
  if (!db) throw new Error("Database unavailable");
  await postForMember(db, opts.postId, opts.email, opts.isAdmin);
  const body = assertCleanText(opts.body, "Comment");
  await db.insert(challengePostComments).values({
    postId: opts.postId,
    userId: opts.userId,
    displayName: opts.isAdmin ? "Lee Anne & Sara" : displayMemberName(opts.name),
    body,
  });
  return { success: true as const };
}

export async function reportPost(opts: { postId: number; userId: number; email: string; reason: string; isAdmin: boolean }) {
  const db = await readyDb();
  if (!db) throw new Error("Database unavailable");
  await postForMember(db, opts.postId, opts.email, opts.isAdmin);
  const reason = assertCleanText(opts.reason, "Report");
  await db.insert(challengePostReports).values({ postId: opts.postId, userId: opts.userId, reason: reason.slice(0, 280) });
  return { success: true as const };
}

export async function moderatePost(opts: { postId: number; action: "pin" | "unpin" | "hide" | "unhide" | "delete" }) {
  const db = await readyDb();
  if (!db) throw new Error("Database unavailable");
  const [post] = await db.select().from(challengePosts).where(eq(challengePosts.id, opts.postId)).limit(1);
  if (!post) throw new Error("Post not found");
  const patch =
    opts.action === "pin"
      ? { pinned: true }
      : opts.action === "unpin"
        ? { pinned: false }
        : opts.action === "hide"
          ? { hidden: true }
          : opts.action === "unhide"
            ? { hidden: false }
            : { deleted: true, hidden: true };
  await db.update(challengePosts).set(patch).where(eq(challengePosts.id, opts.postId));
  if (opts.action === "pin") {
    const settings = await getHubSettings(db);
    if (settings.coachPostEnabled) {
      const { notifyChallengeAudience } = await import("./challengeHubPush");
      await notifyChallengeAudience({
        title: "Lee Anne and Sara pinned a note",
        body: post.body.slice(0, 120),
        audience: "group",
        groupId: post.groupId,
      });
    }
  }
  return { success: true as const };
}

export async function saveGroup(opts: {
  id?: number;
  title: string;
  kind: string;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  dailyGoal?: string | null;
  joinOpen?: boolean;
}) {
  const db = await readyDb();
  if (!db) throw new Error("Database unavailable");
  const title = opts.title.trim();
  if (!title) throw new Error("Title is required");
  if (opts.id) {
    await db
      .update(challengeGroups)
      .set({
        title,
        kind: opts.kind,
        description: opts.description ?? null,
        startDate: opts.startDate || null,
        endDate: opts.endDate || null,
        dailyGoal: opts.dailyGoal ?? null,
        joinOpen: opts.joinOpen ?? true,
      })
      .where(eq(challengeGroups.id, opts.id));
    return { id: opts.id };
  }
  const slug = `${opts.kind}-${Date.now()}`;
  await db.insert(challengeGroups).values({
    slug,
    title,
    kind: opts.kind,
    description: opts.description ?? null,
    startDate: opts.startDate || null,
    endDate: opts.endDate || null,
    dailyGoal: opts.dailyGoal ?? null,
    joinOpen: opts.joinOpen ?? true,
  });
  const [row] = await db.select().from(challengeGroups).where(eq(challengeGroups.slug, slug)).limit(1);
  return { id: row!.id };
}

function challengeDayNumber(today: string, startDate: string): number | null {
  if (today < startDate) return null;
  const end = bellyResetEndDate(startDate);
  if (today > end) return 5;
  const start = Date.UTC(Number(startDate.slice(0, 4)), Number(startDate.slice(5, 7)) - 1, Number(startDate.slice(8, 10)));
  const now = Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, Number(today.slice(8, 10)));
  return Math.round((now - start) / 86400000) + 1;
}

export async function getHubState(opts: { email: string | null; userId?: number | null; name?: string | null; isAdmin: boolean }) {
  const settings = await getBellyResetSettings();
  const hub = await getHubSettings();
  const days = await listDayContent();
  const today = todayMountainDateStr();
  const email = opts.email ? normEmail(opts.email) : null;
  const enrollment = await getBellyResetEnrollmentStatus(email);
  const db = await readyDb();
  let rampJoined = false;
  let rampStartedAt: string | null = null;
  let checkins = emptyCheckins();
  let kickstartToken: string | null = null;
  let paidReferrals = 0;
  let myGiveawayEntries = 0;
  if (db && email) {
    const [ramp] = await db.select().from(bellyResetRampSignups).where(eq(bellyResetRampSignups.email, email)).limit(1);
    rampJoined = !!ramp;
    rampStartedAt = ramp?.rampStartedAt ? calendarDateStr(ramp.rampStartedAt) : null;
    const [signup] = await db.select().from(bellyResetSignups).where(eq(bellyResetSignups.email, email)).limit(1);
    if (signup) {
      checkins = parseCheckins(signup.checkinsJson);
      kickstartToken = signup.kickstartToken;
      if (signup.referralCode) paidReferrals = await countPaidReferrals(signup.referralCode);
    }
    const entries = await listGiveawayEntries();
    myGiveawayEntries = entries.filter((row) => row.email === email).length;
    await syncAutomaticMembership({
      email,
      userId: opts.userId,
      paid: enrollment.paid,
      ramp: rampJoined || enrollment.paid,
    });
  }
  const dayNumber = challengeDayNumber(today, settings.startDate);
  const rampDay =
    enrollment.paid && rampStartedAt
      ? personalRampDayIndex(today, rampStartedAt)
      : rampDayIndex(today, settings.rampStartDate);
  const copy = memberFallbacks();
  const rampGoals = (await listRampGoals()).map((goal) => ({
    ...goal,
    subject: memberCopy(goal.subject, copy.ramp),
    body: memberCopy(goal.body, copy.ramp),
    weekChallenge: memberCopy(goal.weekChallenge, copy.ramp),
  }));
  const memberDays = days.map((day) => ({
    ...day,
    action: memberCopy(day.action, copy.action),
    liveTime: memberCopy(day.liveTime, copy.live),
    videoUrl: day.videoUrl?.trim() || "",
  }));
  const draws = await listGiveawayDraws();
  const announced = draws
    .filter((draw) => !!(draw as { announcedAt?: Date | null }).announcedAt)
    .map((draw) => ({
      dayDate: calendarDateStr(draw.dayDate) ?? String(draw.dayDate),
      winnerName: displayMemberName(draw.winnerName),
    }));
  const groups = email ? await listGroupsForMember({ email, isAdmin: opts.isAdmin }) : [];
  const progress = [];
  for (const group of groups.filter((item) => item.joined)) {
    const rows = email ? await groupProgress(group.id, email) : [];
    progress.push({
      groupId: group.id,
      checkedDates: rows.map((row) => calendarDateStr(row.dayDate) ?? String(row.dayDate)),
      checkedToday: rows.some((row) => (calendarDateStr(row.dayDate) ?? String(row.dayDate)) === today),
    });
  }
  const before = checkins.scoreDay0 ?? checkins.scoreDay1;
  const afterEnd = today > bellyResetEndDate(settings.startDate);
  const personal = email ? await personalKickstart(email) : null;
  const eligibility = await isKickstartEligible({ id: opts.userId, email });
  const offer = programOffer({
    kickstartValid: eligibility.eligible,
    listPrice: RECLAIM_LIST_PRICE,
    kickstartPrice: RECLAIM_KICKSTART_PRICE,
    deadlineLabel: formatKickstartDeadlineLabel(settings.kickstartDeadline),
  });
  const paid = enrollment.paid;
  return {
    screen: hubScreen(paid),
    priceUsd: BELLY_RESET_PRICE_USD,
    challengeRange: formatBellyResetRange(settings.startDate),
    joinMyths: joinMyths(memberDays),
    programName: PROGRAM_DISPLAY_NAME,
    programOffer: offer,
    programCheckoutUrl: eligibility.eligible
      ? personal
        ? kickstartLink(personal.token)
        : "https://mindandbodyresetcoach.com/enroll"
      : "https://mindandbodyresetcoach.com/enroll",
    today,
    startDate: settings.startDate,
    endDate: bellyResetEndDate(settings.startDate),
    rampStartDate: settings.rampStartDate,
    rampEndDate: settings.rampEndDate,
    paid: enrollment.paid,
    rampJoined: rampJoined || enrollment.paid,
    checkoutUrl: checkoutLink(),
    facebookGroupUrl: facebookGroupVisible(hub.facebookGroupUrl),
    dayNumber,
    unlocked: daily3Unlocked(dayNumber ?? 0),
    days: paid ? memberDays : memberDays.map((day) => ({ ...day, truth: "", practice: "", fuel: "", move: "", reset: "", action: "", videoUrl: "", liveUrl: "" })),
    todayContent: paid && dayNumber ? memberDays.find((day) => day.dayNumber === dayNumber) ?? null : null,
    checkins,
    scorecard: scorecardBeforeAfter(before, checkins.scoreDay5),
    rampDay,
    rampGoals,
    groups,
    progress,
    giveawayEntries: myGiveawayEntries,
    announcedWinners: announced,
    referralCode: enrollment.referralCode ?? null,
    referralLink: referralLink(enrollment.referralCode),
    paidReferrals,
    kickstartAvailable: !!enrollment.kickstartAvailable && afterEnd,
    kickstartUrl: personal ? kickstartLink(personal.token) : null,
    showKickstart: !!personal && (afterEnd || personal.source === "christmas"),
    medical: "This challenge is for education, not medical advice. Talk with your doctor before making big changes.",
  };
}

export async function saveHubDaily3(opts: { email: string; dayNumber: number; key: Daily3Key; value: boolean }) {
  const db = await readyDb();
  if (!db) throw new Error("Database unavailable");
  const [row] = await db.select().from(bellyResetSignups).where(eq(bellyResetSignups.email, normEmail(opts.email))).limit(1);
  if (!row?.paidAt) throw new Error("Join the 5-day challenge when you’re ready, and your Daily 3 will be waiting.");
  const checkins = parseCheckins(row.checkinsJson);
  const index = opts.dayNumber - 1;
  if (index < 0 || index > 4) throw new Error("Day must be 1 to 5");
  checkins.days[index] = applyDaily3Toggle({
    dayNumber: opts.dayNumber,
    current: checkins.days[index] ?? { fuel: false, move: false, reset: false },
    key: opts.key,
    value: opts.value,
  });
  return saveBellyResetCheckins({ email: row.email, claimToken: row.claimToken, checkins });
}

export async function saveHubScorecard(opts: {
  email: string;
  which: "scoreDay0" | "scoreDay1" | "scoreDay5";
  score: Scorecard;
}) {
  const db = await readyDb();
  if (!db) throw new Error("Database unavailable");
  const [row] = await db.select().from(bellyResetSignups).where(eq(bellyResetSignups.email, normEmail(opts.email))).limit(1);
  if (!row?.paidAt) throw new Error("Your before-and-after notes open once you’re in the 5-day challenge.");
  const score = parseScorecard(opts.score);
  if (!score) throw new Error("Scorecard needs energy, sleep, cravings, bloating, and mood from 1 to 10");
  const checkins: BellyResetCheckins = parseCheckins(row.checkinsJson);
  checkins[opts.which] = score;
  return saveBellyResetCheckins({ email: row.email, claimToken: row.claimToken, checkins });
}

export async function announceGiveaway(drawId: number) {
  const db = await readyDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(bellyResetGiveawayDraws).set({ announcedAt: new Date() }).where(eq(bellyResetGiveawayDraws.id, drawId));
  return { success: true as const };
}

export async function adminFeed(groupId?: number) {
  const db = await readyDb();
  if (!db) return { posts: [], reports: [] };
  const posts = groupId
    ? await db.select().from(challengePosts).where(eq(challengePosts.groupId, groupId)).orderBy(desc(challengePosts.createdAt))
    : await db.select().from(challengePosts).orderBy(desc(challengePosts.createdAt));
  const reports = await db.select().from(challengePostReports).orderBy(desc(challengePostReports.createdAt));
  return { posts, reports };
}

export async function participationForDay(dayDate: string) {
  const entries = await listGiveawayEntries(dayDate);
  return entries.map((entry) => ({
    dayDate,
    name: displayMemberName(entry.name),
    email: entry.email,
    posted: entry.posted,
  }));
}

export async function memberAllowsChallengePush(userId: number): Promise<boolean> {
  const db = await readyDb();
  if (!db) return false;
  const [prefs] = await db.select().from(habitNotificationPrefs).where(eq(habitNotificationPrefs.userId, userId)).limit(1);
  return prefs?.challengePushEnabled !== false;
}

export async function listPushJobs() {
  const db = await readyDb();
  if (!db) return [];
  return db.select().from(challengeHubPushJobs).orderBy(desc(challengeHubPushJobs.createdAt));
}

export async function savePushJob(opts: {
  title: string;
  body: string;
  audience: string;
  groupId?: number | null;
  sendAt?: Date | null;
  status: "draft" | "scheduled";
}) {
  const db = await readyDb();
  if (!db) throw new Error("Database unavailable");
  await db.insert(challengeHubPushJobs).values({
    title: opts.title.trim(),
    body: opts.body.trim(),
    audience: opts.audience,
    groupId: opts.groupId ?? null,
    sendAt: opts.sendAt ?? null,
    status: opts.status,
  });
  return { success: true as const };
}

async function personalKickstart(email: string): Promise<{ token: string; source: "challenge" | "christmas" } | null> {
  if (await isKickstartOfferEnded()) return null;
  const db = await readyDb();
  if (!db) return null;
  const [signup] = await db.select().from(bellyResetSignups).where(eq(bellyResetSignups.email, normEmail(email))).limit(1);
  if (signup?.kickstartToken) {
    const resolved = await resolveKickstartOffer({ token: signup.kickstartToken, email });
    if (resolved.ok) return { token: signup.kickstartToken, source: "challenge" };
  }
  const [christmas] = await db
    .select()
    .from(bellyResetChristmasKickstart)
    .where(eq(bellyResetChristmasKickstart.email, normEmail(email)))
    .limit(1);
  if (christmas?.token && !christmas.usedAt) {
    const resolved = await resolveKickstartOffer({ token: christmas.token, email });
    if (resolved.ok) return { token: christmas.token, source: "christmas" };
  }
  return null;
}

export async function startChallengeCheckout(opts: {
  email: string;
  firstName: string;
  userId: number;
  origin: string;
}) {
  const { createBellyResetCheckoutSession, isBellyResetStripeConfigured, bellyResetCheckoutClosedMessage } = await import("./bellyResetCheckout");
  if (!isBellyResetStripeConfigured()) throw new Error(bellyResetCheckoutClosedMessage());
  const email = normEmail(opts.email);
  const session = await createBellyResetCheckoutSession({
    customerEmail: email,
    origin: opts.origin,
    userId: opts.userId,
    successUrl: `${opts.origin}/habit-tracker?focus=belly-reset&joined=1&session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${opts.origin}/habit-tracker?focus=belly-reset`,
  });
  return { url: session.url, customerEmail: email, userId: opts.userId };
}

export async function startProgramCheckout(opts: {
  email: string;
  firstName: string;
  userId: number;
  origin: string;
}) {
  const Stripe = (await import("stripe")).default;
  const { ENV } = await import("./_core/env");
  const { reclaimQuote } = await import("@shared/programPricing");
  if (!ENV.stripeSecretKey?.trim()) throw new Error("Checkout is taking a short pause. Please try again in a little while.");
  const eligibility = await isKickstartEligible({ id: opts.userId, email: opts.email });
  const personal = eligibility.eligible ? await personalKickstart(opts.email) : null;
  const quote = reclaimQuote(eligibility.eligible);
  const stripe = new Stripe(ENV.stripeSecretKey, { apiVersion: "2026-02-25.clover" });
  const email = normEmail(opts.email);
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    allow_promotion_codes: true,
    customer_email: email,
    client_reference_id: String(opts.userId),
    line_items: [
      {
        price_data: {
          currency: "usd",
          unit_amount: quote.fullCents,
          product_data: {
            name: eligibility.eligible ? "6 Habits in 6 Weeks — New Year's Kickstart" : "6 Habits in 6 Weeks",
            description: "Six weeks of one-on-one coaching to build the habits you want to keep.",
          },
        },
        quantity: 1,
      },
    ],
    metadata: {
      plan: "full",
      kickstart: eligibility.eligible ? "1" : "0",
      kickstart_token: personal?.token ?? "",
      user_id: String(opts.userId),
      customer_email: email,
      customer_name: opts.firstName.trim() || "Friend",
      app_account: "1",
    },
    success_url: `${opts.origin}/habit-tracker?focus=six-habits&joined=1&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${opts.origin}/habit-tracker?focus=six-habits`,
  });
  return { url: session.url, customerEmail: email, userId: opts.userId, kickstart: eligibility.eligible };
}

export { addDaysYmd, userByEmail };
