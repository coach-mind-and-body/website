import crypto from "crypto";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import { seasonalCampaigns, seasonalCampaignSignups, subscribers } from "../drizzle/schema";
import {
  BELLY_RESET_DEFAULT_START,
  RAMP_DEFAULT_END,
  RAMP_DEFAULT_START,
  BELLY_RESET_DAYS,
  checkoutPaymentConfirmed,
  dueBellyResetSteps,
  evaluateKickstartLink,
  kickstartEnrollUrl,
  personalRampDayIndex,
  emptyCheckins,
  isFiveForFive,
  isYmd,
  parseBellyType,
  parseCheckins,
  parseScorecard,
  parseTags,
  rampDayIndex,
  referralRewardEarned,
  scorecardTotal,
  tagsForSignup,
  bellyResetCopyLooksUnfinished,
  type BellyResetCheckins,
  type BellyType,
  type Scorecard,
} from "@shared/bellyReset";
import { CHRISTMAS_SLUG } from "@shared/campaigns";
import { calendarDateStr, dateToMountainDateStr, todayMountainDateStr } from "../lib/mountainTime";
import { getDb } from "./db";
import { isEmailOptedOut, sendMarketingEmail } from "./emailMarketing";
import { BELLY_RESET_REASON_LINE, buildBellyResetEmail } from "./emails/bellyReset";
import { buildRampUpEmail, buildRemarketingEmail } from "./emails/bellyResetExtras";
import { ensureBellyResetSchema } from "./ensureBellyResetSchema";
import {
  bellyResetEmailSends,
  bellyResetGiveawayDraws,
  bellyResetGiveawayEntries,
  bellyResetPendingCheckouts,
  bellyResetRampGoals,
  bellyResetRampSends,
  bellyResetRampSignups,
  bellyResetRemarketingSends,
  bellyResetSettings,
  bellyResetSignups,
} from "./bellyResetTables";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

function newClaimToken() {
  return crypto.randomBytes(24).toString("hex");
}

function newReferralCode() {
  return crypto.randomBytes(5).toString("hex");
}

function newKickstartToken() {
  return crypto.randomBytes(24).toString("hex");
}

function normEmail(email: string) {
  return email.toLowerCase().trim();
}

async function readyDb(): Promise<Db | null> {
  const db = await getDb();
  if (!db) return null;
  await ensureBellyResetSchema(db);
  return db;
}

export async function getBellyResetSettings(db?: Db | null) {
  const conn = db ?? (await readyDb());
  if (!conn) {
    return {
      startDate: BELLY_RESET_DEFAULT_START,
      rampStartDate: RAMP_DEFAULT_START,
      rampEndDate: RAMP_DEFAULT_END,
      remarketingEnabled: false,
    };
  }
  const [row] = await conn.select().from(bellyResetSettings).where(eq(bellyResetSettings.id, 1)).limit(1);
  return {
    startDate: calendarDateStr(row?.startDate) ?? BELLY_RESET_DEFAULT_START,
    rampStartDate: calendarDateStr(row?.rampStartDate) ?? RAMP_DEFAULT_START,
    rampEndDate: calendarDateStr(row?.rampEndDate) ?? RAMP_DEFAULT_END,
    remarketingEnabled: !!row?.remarketingEnabled,
  };
}

export async function getBellyResetStartDate(db?: Db | null): Promise<string> {
  return (await getBellyResetSettings(db)).startDate;
}

export async function setBellyResetDates(opts: {
  startDate?: string;
  rampStartDate?: string;
  rampEndDate?: string;
}) {
  const db = await readyDb();
  if (!db) throw new Error("Database unavailable");
  const current = await getBellyResetSettings(db);
  const startDate = opts.startDate ?? current.startDate;
  const rampStartDate = opts.rampStartDate ?? current.rampStartDate;
  const rampEndDate = opts.rampEndDate ?? current.rampEndDate;
  if (![startDate, rampStartDate, rampEndDate].every(isYmd)) {
    throw new Error("Dates must be YYYY-MM-DD");
  }
  await db
    .insert(bellyResetSettings)
    .values({ id: 1, startDate, rampStartDate, rampEndDate, remarketingEnabled: current.remarketingEnabled })
    .onDuplicateKeyUpdate({ set: { startDate, rampStartDate, rampEndDate } });
  return getBellyResetSettings(db);
}

export async function setBellyResetStartDate(startDate: string): Promise<string> {
  const next = await setBellyResetDates({ startDate });
  return next.startDate;
}

export async function setRemarketingEnabled(enabled: boolean) {
  const db = await readyDb();
  if (!db) throw new Error("Database unavailable");
  const current = await getBellyResetSettings(db);
  await db
    .insert(bellyResetSettings)
    .values({
      id: 1,
      startDate: current.startDate,
      rampStartDate: current.rampStartDate,
      rampEndDate: current.rampEndDate,
      remarketingEnabled: enabled,
    })
    .onDuplicateKeyUpdate({ set: { remarketingEnabled: enabled } });
  return enabled;
}

async function mergeSubscriberTags(db: Db, email: string, firstName: string | null, tags: string[]) {
  const [existing] = await db.select().from(subscribers).where(eq(subscribers.email, email)).limit(1);
  if (existing) {
    const current = parseTags(existing.segments);
    const next = tagsForSignup({ existing: [...current, ...tags], paid: tags.includes("belly_reset_paid") });
    await db
      .update(subscribers)
      .set({
        segments: JSON.stringify(next),
        firstName: firstName?.trim() || existing.firstName,
      })
      .where(eq(subscribers.id, existing.id));
    return;
  }
  await db.insert(subscribers).values({
    email,
    firstName: firstName?.trim() || null,
    segments: JSON.stringify(tagsForSignup({ existing: tags, paid: true })),
  });
}

async function sentStepsFor(db: Db, signupId: number): Promise<number[]> {
  const rows = await db
    .select({ step: bellyResetEmailSends.step })
    .from(bellyResetEmailSends)
    .where(eq(bellyResetEmailSends.signupId, signupId));
  return rows.map((r) => r.step);
}

async function markSent(db: Db, signupId: number, step: number) {
  try {
    await db.insert(bellyResetEmailSends).values({ signupId, step });
  } catch (err) {
    const text = String(err);
    if (text.includes("Duplicate") || text.includes("ER_DUP_ENTRY")) return;
    throw err;
  }
}

export async function sendBellyResetStep(opts: {
  signupId: number;
  email: string;
  firstName: string | null;
  bellyType: BellyType | null;
  step: number;
  startDate: string;
  referralCode?: string | null;
  kickstartToken?: string | null;
}): Promise<boolean> {
  const db = await readyDb();
  if (!db) return false;
  const already = await sentStepsFor(db, opts.signupId);
  if (already.includes(opts.step)) return true;

  const [sub] = await db
    .select({ segments: subscribers.segments })
    .from(subscribers)
    .where(eq(subscribers.email, opts.email))
    .limit(1);
  if (sub && isEmailOptedOut(sub.segments)) {
    await markSent(db, opts.signupId, opts.step);
    return true;
  }

  const email = buildBellyResetEmail({
    step: opts.step,
    firstName: opts.firstName || "Friend",
    bellyType: opts.bellyType,
    startDate: opts.startDate,
    referralCode: opts.referralCode,
    kickstartToken: opts.kickstartToken,
  });
  if (bellyResetCopyLooksUnfinished(email.subject, email.html, email.text, email.previewText, email.headline)) {
    console.error("[belly-reset] skipped unfinished challenge email", { step: opts.step, signupId: opts.signupId });
    return false;
  }
  const result = await sendMarketingEmail({
    to: opts.email,
    toName: opts.firstName || "Friend",
    subject: email.subject,
    htmlBody: email.html,
    textBody: email.text,
    reasonLine: BELLY_RESET_REASON_LINE,
    tags: [
      { name: "campaign", value: "belly_reset" },
      { name: "step", value: String(opts.step) },
    ],
  });
  if (!result.ok && !result.skipped) return false;
  await markSent(db, opts.signupId, opts.step);
  return true;
}

export async function savePendingCheckout(opts: {
  email: string;
  firstName: string;
  bellyType?: string | null;
  referredByCode?: string | null;
  stripeSessionId: string;
}) {
  const db = await readyDb();
  if (!db) throw new Error("Database unavailable");
  await db.insert(bellyResetPendingCheckouts).values({
    email: normEmail(opts.email),
    firstName: opts.firstName.trim(),
    bellyType: parseBellyType(opts.bellyType),
    referredByCode: opts.referredByCode?.trim() || null,
    stripeSessionId: opts.stripeSessionId,
  });
}

/** Enroll only after Stripe confirms payment. Safe to call twice for the same session. */
export async function enrollPaidBellyReset(opts: {
  sessionId: string;
  email: string;
  firstName?: string | null;
  bellyType?: string | null;
  referredByCode?: string | null;
  paymentConfirmed: boolean;
}): Promise<{ claimToken: string; startDate: string; bellyType: BellyType | null; alreadyPaid: boolean }> {
  if (!opts.paymentConfirmed) {
    throw new Error("Payment is not confirmed");
  }
  const db = await readyDb();
  if (!db) throw new Error("We couldn't save your signup. Please try again.");

  const email = normEmail(opts.email);
  const startDate = await getBellyResetStartDate(db);
  const [pending] = await db
    .select()
    .from(bellyResetPendingCheckouts)
    .where(eq(bellyResetPendingCheckouts.stripeSessionId, opts.sessionId))
    .limit(1);

  const firstName = opts.firstName?.trim() || pending?.firstName || null;
  const bellyType = parseBellyType(opts.bellyType) ?? parseBellyType(pending?.bellyType);
  const referredByCode = opts.referredByCode?.trim() || pending?.referredByCode || null;

  const [bySession] = await db
    .select()
    .from(bellyResetSignups)
    .where(eq(bellyResetSignups.stripeSessionId, opts.sessionId))
    .limit(1);
  if (bySession?.paidAt) {
    return {
      claimToken: bySession.claimToken,
      startDate,
      bellyType: parseBellyType(bySession.bellyType),
      alreadyPaid: true,
    };
  }

  const [existing] = await db.select().from(bellyResetSignups).where(eq(bellyResetSignups.email, email)).limit(1);
  const claimToken = existing?.claimToken ?? newClaimToken();
  const referralCode = existing?.referralCode ?? newReferralCode();
  const kickstartToken = existing?.kickstartToken ?? newKickstartToken();
  const storedType = parseBellyType(existing?.bellyType) ?? bellyType;
  const tags = tagsForSignup({
    bellyType: storedType,
    existing: parseTags(existing?.tagsJson),
    paid: true,
    fiveForFive: existing ? isFiveForFive(parseCheckins(existing.checkinsJson)) : false,
  });

  let signupId: number;
  if (existing) {
    signupId = existing.id;
    await db
      .update(bellyResetSignups)
      .set({
        firstName: firstName || existing.firstName,
        bellyType: storedType,
        tagsJson: JSON.stringify(tags),
        paidAt: existing.paidAt ?? new Date(),
        stripeSessionId: opts.sessionId,
        referralCode,
        referredByCode: existing.referredByCode || referredByCode,
        kickstartToken,
      })
      .where(eq(bellyResetSignups.id, existing.id));
  } else {
    const inserted = await db
      .insert(bellyResetSignups)
      .values({
        email,
        firstName,
        bellyType: storedType,
        tagsJson: JSON.stringify(tags),
        checkinsJson: JSON.stringify(emptyCheckins()),
        claimToken,
        paidAt: new Date(),
        stripeSessionId: opts.sessionId,
        referralCode,
        referredByCode,
        kickstartToken,
      })
      .$returningId();
    signupId = inserted[0]?.id;
    if (!signupId) throw new Error("We couldn't save your signup. Please try again.");
  }

  await mergeSubscriberTags(db, email, firstName, tags);
  await refreshReferralReward(db, referredByCode);
  await enrollRampUp({
    email,
    firstName,
    bellyType: storedType,
    source: "challenge",
    startImmediately: true,
  });

  if (!existing?.paidAt) {
    await sendBellyResetStep({
      signupId,
      email,
      firstName,
      bellyType: storedType,
      step: 0,
      startDate,
      referralCode,
      kickstartToken,
    });
  }

  return { claimToken, startDate, bellyType: storedType, alreadyPaid: !!existing?.paidAt };
}

export async function confirmBellyResetCheckout(session: {
  id: string;
  payment_status?: string | null;
  status?: string | null;
  customer_details?: { email?: string | null; name?: string | null } | null;
  metadata?: Record<string, string> | null;
}) {
  if (!checkoutPaymentConfirmed(session)) {
    throw new Error("Payment is not confirmed");
  }
  const email = session.customer_details?.email || session.metadata?.customer_email;
  if (!email) throw new Error("Checkout is missing an email");
  return enrollPaidBellyReset({
    sessionId: session.id,
    email,
    firstName: session.customer_details?.name || session.metadata?.customer_name,
    bellyType: session.metadata?.belly_type,
    referredByCode: session.metadata?.referral_code,
    paymentConfirmed: true,
  });
}

export async function isPaidBellyResetParticipant(email: string | null | undefined): Promise<boolean> {
  if (!email) return false;
  const db = await readyDb();
  if (!db) return false;
  const [row] = await db
    .select({ paidAt: bellyResetSignups.paidAt })
    .from(bellyResetSignups)
    .where(eq(bellyResetSignups.email, normEmail(email)))
    .limit(1);
  return !!row?.paidAt;
}

export async function getBellyResetEnrollmentStatus(email: string | null | undefined) {
  if (!email) return { enrolled: false, paid: false, kickstartAvailable: false };
  const db = await readyDb();
  if (!db) return { enrolled: false, paid: false, kickstartAvailable: false };
  const [row] = await db.select().from(bellyResetSignups).where(eq(bellyResetSignups.email, normEmail(email))).limit(1);
  if (!row) return { enrolled: false, paid: false, kickstartAvailable: false };
  return {
    enrolled: true,
    paid: !!row.paidAt,
    kickstartAvailable: !!row.paidAt && !!row.kickstartToken && !row.kickstartUsedAt,
    kickstartUsed: !!row.kickstartUsedAt,
    referralCode: row.referralCode,
    bellyType: parseBellyType(row.bellyType),
  };
}

export async function resolveKickstartOffer(opts: { token?: string | null; email?: string | null }) {
  if (!opts.token?.trim()) return { ok: false as const, reason: "missing" as const };
  const db = await readyDb();
  if (!db) return { ok: false as const, reason: "missing" as const };
  const [row] = await db
    .select()
    .from(bellyResetSignups)
    .where(eq(bellyResetSignups.kickstartToken, opts.token.trim()))
    .limit(1);
  const result = evaluateKickstartLink({
    token: opts.token,
    email: opts.email,
    record: row
      ? {
          email: row.email,
          paidAt: row.paidAt,
          kickstartToken: row.kickstartToken,
          kickstartUsedAt: row.kickstartUsedAt,
        }
      : null,
  });
  if (!result.ok) return result;
  return { ok: true as const, email: row!.email, token: row!.kickstartToken! };
}

export async function consumeKickstartLink(opts: { token?: string | null; email?: string | null }) {
  const resolved = await resolveKickstartOffer(opts);
  if (!resolved.ok) return resolved;
  const db = await readyDb();
  if (!db) return { ok: false as const, reason: "missing" as const };
  await db
    .update(bellyResetSignups)
    .set({ kickstartUsedAt: new Date() })
    .where(and(eq(bellyResetSignups.kickstartToken, resolved.token), eq(bellyResetSignups.email, resolved.email)));
  return resolved;
}

export function getChallengeDayContent(dayNumber: number) {
  return BELLY_RESET_DAYS.find((day) => day.n === dayNumber) ?? null;
}

async function refreshReferralReward(db: Db, referredByCode: string | null) {
  if (!referredByCode) return;
  const [referrer] = await db
    .select()
    .from(bellyResetSignups)
    .where(eq(bellyResetSignups.referralCode, referredByCode))
    .limit(1);
  if (!referrer) return;
  const paid = await db
    .select({ id: bellyResetSignups.id })
    .from(bellyResetSignups)
    .where(and(eq(bellyResetSignups.referredByCode, referredByCode), isNotNull(bellyResetSignups.paidAt)));
  if (referralRewardEarned(paid.length) && !referrer.rewardEarnedAt) {
    await db
      .update(bellyResetSignups)
      .set({ rewardEarnedAt: new Date() })
      .where(eq(bellyResetSignups.id, referrer.id));
  }
}

export async function countPaidReferrals(referralCode: string): Promise<number> {
  const db = await readyDb();
  if (!db) return 0;
  const rows = await db
    .select({ id: bellyResetSignups.id })
    .from(bellyResetSignups)
    .where(and(eq(bellyResetSignups.referredByCode, referralCode), isNotNull(bellyResetSignups.paidAt)));
  return rows.length;
}

export async function saveBellyResetCheckins(opts: {
  email: string;
  claimToken: string;
  checkins: BellyResetCheckins;
}): Promise<{ tags: string[]; fiveForFive: boolean }> {
  const db = await readyDb();
  if (!db) throw new Error("Database unavailable");
  const email = normEmail(opts.email);
  const [row] = await db
    .select()
    .from(bellyResetSignups)
    .where(and(eq(bellyResetSignups.email, email), eq(bellyResetSignups.claimToken, opts.claimToken)))
    .limit(1);
  if (!row?.paidAt) throw new Error("Paid signup not found");

  const checkins = parseCheckins(opts.checkins);
  const fiveForFive = isFiveForFive(checkins);
  const bellyType = parseBellyType(row.bellyType);
  const tags = tagsForSignup({
    bellyType,
    existing: parseTags(row.tagsJson),
    fiveForFive,
    paid: true,
  });
  await db
    .update(bellyResetSignups)
    .set({
      checkinsJson: JSON.stringify(checkins),
      scoreDay0Json: checkins.scoreDay0 ? JSON.stringify(checkins.scoreDay0) : row.scoreDay0Json,
      scoreDay1Json: checkins.scoreDay1 ? JSON.stringify(checkins.scoreDay1) : row.scoreDay1Json,
      scoreDay5Json: checkins.scoreDay5 ? JSON.stringify(checkins.scoreDay5) : row.scoreDay5Json,
      scoreDay1: scorecardTotal(checkins.scoreDay1 ?? checkins.scoreDay0),
      scoreDay5: scorecardTotal(checkins.scoreDay5),
      tagsJson: JSON.stringify(tags),
    })
    .where(eq(bellyResetSignups.id, row.id));
  await mergeSubscriberTags(db, email, row.firstName, tags);
  return { tags, fiveForFive };
}

export async function saveBellyResetScorecard(opts: {
  email: string;
  claimToken: string;
  which: "scoreDay0" | "scoreDay1" | "scoreDay5";
  score: Scorecard;
}) {
  const db = await readyDb();
  if (!db) throw new Error("Database unavailable");
  const [row] = await db
    .select()
    .from(bellyResetSignups)
    .where(and(eq(bellyResetSignups.email, normEmail(opts.email)), eq(bellyResetSignups.claimToken, opts.claimToken)))
    .limit(1);
  if (!row?.paidAt) throw new Error("Paid signup not found");
  const checkins = parseCheckins(row.checkinsJson);
  const score = parseScorecard(opts.score);
  if (!score) throw new Error("Scorecard needs energy, sleep, cravings, bloating, and mood from 1 to 10");
  checkins[opts.which] = score;
  return saveBellyResetCheckins({ email: opts.email, claimToken: opts.claimToken, checkins });
}

export async function listBellyResetSignups() {
  const db = await readyDb();
  if (!db) return [];
  const rows = await db.select().from(bellyResetSignups).orderBy(desc(bellyResetSignups.createdAt));
  const paidCounts = new Map<string, number>();
  for (const row of rows) {
    if (row.paidAt && row.referredByCode) {
      paidCounts.set(row.referredByCode, (paidCounts.get(row.referredByCode) ?? 0) + 1);
    }
  }
  return rows.map((row) => ({
    id: row.id,
    email: row.email,
    firstName: row.firstName,
    bellyType: parseBellyType(row.bellyType),
    tags: parseTags(row.tagsJson),
    checkins: parseCheckins(row.checkinsJson),
    scoreDay0: parseScorecard(row.scoreDay0Json) ?? parseCheckins(row.checkinsJson).scoreDay0,
    scoreDay1: parseScorecard(row.scoreDay1Json) ?? parseCheckins(row.checkinsJson).scoreDay1,
    scoreDay5: parseScorecard(row.scoreDay5Json) ?? parseCheckins(row.checkinsJson).scoreDay5,
    fiveForFive: isFiveForFive(parseCheckins(row.checkinsJson)),
    paidAt: row.paidAt,
    referralCode: row.referralCode,
    referredByCode: row.referredByCode,
    paidReferrals: row.referralCode ? paidCounts.get(row.referralCode) ?? 0 : 0,
    rewardEarned: !!row.rewardEarnedAt || referralRewardEarned(row.referralCode ? paidCounts.get(row.referralCode) ?? 0 : 0),
    createdAt: row.createdAt,
  }));
}

export async function enrollRampUp(opts: {
  email: string;
  firstName?: string | null;
  bellyType?: string | null;
  source?: "free" | "challenge";
  startImmediately?: boolean;
}) {
  const db = await readyDb();
  if (!db) throw new Error("We couldn't save your warm-up signup. Please try again.");
  const email = normEmail(opts.email);
  const [existing] = await db.select().from(bellyResetRampSignups).where(eq(bellyResetRampSignups.email, email)).limit(1);
  const startedAt = opts.startImmediately ? new Date() : existing?.rampStartedAt ?? null;
  if (!existing) {
    await db.insert(bellyResetRampSignups).values({
      email,
      firstName: opts.firstName?.trim() || null,
      bellyType: parseBellyType(opts.bellyType),
      source: opts.source ?? "free",
      rampStartedAt: startedAt,
    });
  } else if (opts.startImmediately && !existing.rampStartedAt) {
    await db
      .update(bellyResetRampSignups)
      .set({
        source: opts.source ?? existing.source,
        rampStartedAt: new Date(),
        firstName: opts.firstName?.trim() || existing.firstName,
      })
      .where(eq(bellyResetRampSignups.id, existing.id));
  }
  await mergeSubscriberTags(db, email, opts.firstName ?? null, ["leadgen_belly_ramp"]);
  return { success: true as const };
}

export async function signupRampUp(opts: { email: string; firstName?: string | null; bellyType?: string | null }) {
  return enrollRampUp({ ...opts, source: "free", startImmediately: false });
}

export async function listRampGoals() {
  const db = await readyDb();
  if (!db) return [];
  return db.select().from(bellyResetRampGoals).orderBy(bellyResetRampGoals.dayIndex);
}

export async function saveRampGoal(opts: { dayIndex: number; subject: string; body: string; weekChallenge?: string | null }) {
  const db = await readyDb();
  if (!db) throw new Error("Database unavailable");
  await db
    .insert(bellyResetRampGoals)
    .values({
      dayIndex: opts.dayIndex,
      subject: opts.subject,
      body: opts.body,
      weekChallenge: opts.weekChallenge ?? null,
    })
    .onDuplicateKeyUpdate({
      set: { subject: opts.subject, body: opts.body, weekChallenge: opts.weekChallenge ?? null },
    });
}

export async function enterGiveaway(opts: {
  name: string;
  email: string;
  posted: string;
  link?: string | null;
  dayDate?: string;
}) {
  const db = await readyDb();
  if (!db) throw new Error("Database unavailable");
  const dayDate = opts.dayDate && isYmd(opts.dayDate) ? opts.dayDate : todayMountainDateStr();
  await db.insert(bellyResetGiveawayEntries).values({
    dayDate,
    name: opts.name.trim(),
    email: normEmail(opts.email),
    posted: opts.posted.trim(),
    link: opts.link?.trim() || null,
  });
  return { success: true as const, dayDate };
}

export async function listGiveawayEntries(dayDate?: string) {
  const db = await readyDb();
  if (!db) return [];
  if (dayDate) {
    return db
      .select()
      .from(bellyResetGiveawayEntries)
      .where(eq(bellyResetGiveawayEntries.dayDate, dayDate))
      .orderBy(desc(bellyResetGiveawayEntries.createdAt));
  }
  return db.select().from(bellyResetGiveawayEntries).orderBy(desc(bellyResetGiveawayEntries.createdAt));
}

export function pickRandomWinner<T>(entries: T[], randomInt = (max: number) => crypto.randomInt(max)): T | null {
  if (entries.length === 0) return null;
  return entries[randomInt(entries.length)] ?? null;
}

export async function drawGiveawayWinner(dayDate: string) {
  const db = await readyDb();
  if (!db) throw new Error("Database unavailable");
  const entries = await listGiveawayEntries(dayDate);
  const winner = pickRandomWinner(entries);
  if (!winner) throw new Error("No entries for that day");
  await db.insert(bellyResetGiveawayDraws).values({
    dayDate,
    winnerEntryId: winner.id,
    winnerName: winner.name,
    winnerEmail: winner.email,
  });
  return winner;
}

export async function listGiveawayDraws() {
  const db = await readyDb();
  if (!db) return [];
  return db.select().from(bellyResetGiveawayDraws).orderBy(desc(bellyResetGiveawayDraws.drawnAt));
}

export async function processBellyResetEmails(): Promise<{ sent: number }> {
  const db = await readyDb();
  if (!db) return { sent: 0 };
  const startDate = await getBellyResetStartDate(db);
  const today = todayMountainDateStr();
  const signups = await db.select().from(bellyResetSignups).where(isNotNull(bellyResetSignups.paidAt));
  let sent = 0;
  for (const row of signups) {
    const signupDate = dateToMountainDateStr(new Date(row.paidAt ?? row.createdAt));
    const due = dueBellyResetSteps({
      today,
      startDate,
      signupDate,
      sentSteps: await sentStepsFor(db, row.id),
    });
    for (const step of due) {
      const ok = await sendBellyResetStep({
        signupId: row.id,
        email: row.email,
        firstName: row.firstName,
        bellyType: parseBellyType(row.bellyType),
        step,
        startDate,
        referralCode: row.referralCode,
        kickstartToken: row.kickstartToken,
      });
      if (ok) sent += 1;
    }
  }
  return { sent };
}

export async function processRampUpEmails(): Promise<{ sent: number }> {
  const db = await readyDb();
  if (!db) return { sent: 0 };
  const settings = await getBellyResetSettings(db);
  const today = todayMountainDateStr();
  const signups = await db.select().from(bellyResetRampSignups);
  let sent = 0;
  for (const row of signups) {
    const personalStart = row.rampStartedAt ? dateToMountainDateStr(new Date(row.rampStartedAt)) : null;
    const dayIndex =
      row.source === "challenge" && personalStart
        ? personalRampDayIndex(today, personalStart)
        : today <= settings.rampEndDate
          ? rampDayIndex(today, settings.rampStartDate)
          : null;
    if (!dayIndex) continue;
    const [goal] = await db.select().from(bellyResetRampGoals).where(eq(bellyResetRampGoals.dayIndex, dayIndex)).limit(1);
    if (!goal) continue;
    const [already] = await db
      .select()
      .from(bellyResetRampSends)
      .where(and(eq(bellyResetRampSends.signupId, row.id), eq(bellyResetRampSends.dayIndex, dayIndex)))
      .limit(1);
    if (already) continue;
    if (bellyResetCopyLooksUnfinished(goal.subject, goal.body, goal.weekChallenge)) {
      console.error("[belly-reset] skipped unfinished warm-up email", { dayIndex, signupId: row.id });
      continue;
    }
    const email = buildRampUpEmail({
      firstName: row.firstName || "Friend",
      dayIndex,
      subject: goal.subject,
      body: goal.body,
      weekChallenge: goal.weekChallenge,
    });
    if (bellyResetCopyLooksUnfinished(email.subject, email.html, email.text)) {
      console.error("[belly-reset] skipped unfinished warm-up email", { dayIndex, signupId: row.id });
      continue;
    }
    const result = await sendMarketingEmail({
      to: row.email,
      toName: row.firstName || "Friend",
      subject: email.subject,
      htmlBody: email.html,
      textBody: email.text,
      reasonLine: "You're receiving this because you joined the free 2-week Belly Reset ramp-up.",
      tags: [{ name: "campaign", value: "belly_ramp" }],
    });
    if (!result.ok && !result.skipped) continue;
    await db.insert(bellyResetRampSends).values({ signupId: row.id, dayIndex });
    sent += 1;
  }
  return { sent };
}

async function christmasSignupEmails(db: Db): Promise<{ email: string; firstName: string | null }[]> {
  const [campaign] = await db
    .select({ id: seasonalCampaigns.id })
    .from(seasonalCampaigns)
    .where(eq(seasonalCampaigns.slug, CHRISTMAS_SLUG))
    .limit(1);
  if (!campaign) return [];
  return db
    .select({ email: seasonalCampaignSignups.email, firstName: seasonalCampaignSignups.firstName })
    .from(seasonalCampaignSignups)
    .where(eq(seasonalCampaignSignups.campaignId, campaign.id));
}

export async function previewRemarketingEmail(step: number) {
  return buildRemarketingEmail({ firstName: "Friend", step });
}

export async function sendRemarketingTest(to: string, step: number) {
  const email = buildRemarketingEmail({ firstName: "Friend", step });
  if (bellyResetCopyLooksUnfinished(email.subject, email.html, email.text, email.previewText)) {
    console.error("[belly-reset] skipped unfinished remarketing test email", { step });
    return { ok: false, skipped: true };
  }
  return sendMarketingEmail({
    to,
    toName: "Friend",
    subject: `[Test] ${email.subject}`,
    htmlBody: email.html,
    textBody: email.text,
    reasonLine: "This is a test of the 12 Days remarketing sequence.",
    tags: [{ name: "campaign", value: "belly_remarketing_test" }],
  });
}

/** Sends only when admin enabled the sequence. Never runs a blast on deploy by itself. */
export async function processRemarketingEmails(opts?: { forceStep?: number }): Promise<{ sent: number; skipped: string }> {
  const db = await readyDb();
  if (!db) return { sent: 0, skipped: "no-db" };
  const settings = await getBellyResetSettings(db);
  if (!settings.remarketingEnabled && opts?.forceStep == null) {
    return { sent: 0, skipped: "disabled" };
  }
  const people = await christmasSignupEmails(db);
  let sent = 0;
  for (const person of people) {
    for (const step of opts?.forceStep != null ? [opts.forceStep] : [0, 1, 2]) {
      const [already] = await db
        .select()
        .from(bellyResetRemarketingSends)
        .where(and(eq(bellyResetRemarketingSends.email, person.email), eq(bellyResetRemarketingSends.step, step)))
        .limit(1);
      if (already) continue;
      if (opts?.forceStep == null && step > 0) {
        const [prev] = await db
          .select()
          .from(bellyResetRemarketingSends)
          .where(and(eq(bellyResetRemarketingSends.email, person.email), eq(bellyResetRemarketingSends.step, step - 1)))
          .limit(1);
        if (!prev) continue;
        const waitDays = step === 1 ? 2 : 2;
        const due = new Date(prev.sentAt);
        due.setDate(due.getDate() + waitDays);
        if (new Date() < due) continue;
      }
      const email = buildRemarketingEmail({ firstName: person.firstName || "Friend", step });
      if (bellyResetCopyLooksUnfinished(email.subject, email.html, email.text, email.previewText)) {
        console.error("[belly-reset] skipped unfinished remarketing email", { step, email: person.email });
        continue;
      }
      const result = await sendMarketingEmail({
        to: person.email,
        toName: person.firstName || "Friend",
        subject: email.subject,
        htmlBody: email.html,
        textBody: email.text,
        reasonLine: "You're receiving this because you signed up for 12 Days of Christmas.",
        tags: [{ name: "campaign", value: "belly_remarketing" }],
      });
      if (!result.ok && !result.skipped) continue;
      await db.insert(bellyResetRemarketingSends).values({ email: person.email, step });
      sent += 1;
      if (opts?.forceStep == null) break; // one email a day per person
    }
  }
  return { sent, skipped: "" };
}

export async function processBellyResetJobs() {
  const challenge = await processBellyResetEmails();
  const ramp = await processRampUpEmails();
  const remarketing = await processRemarketingEmails();
  return { challenge, ramp, remarketing };
}
