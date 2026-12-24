import crypto from "crypto";
import { and, desc, eq } from "drizzle-orm";
import { subscribers } from "../drizzle/schema";
import {
  BELLY_RESET_DEFAULT_START,
  dueBellyResetSteps,
  emptyCheckins,
  isFiveForFive,
  isYmd,
  parseBellyType,
  parseCheckins,
  parseTags,
  tagsForSignup,
  type BellyResetCheckins,
  type BellyType,
} from "@shared/bellyReset";
import { calendarDateStr, dateToMountainDateStr, todayMountainDateStr } from "../lib/mountainTime";
import { getDb } from "./db";
import { isEmailOptedOut, sendMarketingEmail } from "./emailMarketing";
import {
  BELLY_RESET_REASON_LINE,
  buildBellyResetEmail,
} from "./emails/bellyReset";
import { ensureBellyResetSchema } from "./ensureBellyResetSchema";
import {
  bellyResetEmailSends,
  bellyResetSettings,
  bellyResetSignups,
} from "./bellyResetTables";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

function newClaimToken() {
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

export async function getBellyResetStartDate(db?: Db | null): Promise<string> {
  const conn = db ?? (await readyDb());
  if (!conn) return BELLY_RESET_DEFAULT_START;
  const [row] = await conn.select().from(bellyResetSettings).where(eq(bellyResetSettings.id, 1)).limit(1);
  return calendarDateStr(row?.startDate) ?? BELLY_RESET_DEFAULT_START;
}

export async function setBellyResetStartDate(startDate: string): Promise<string> {
  if (!isYmd(startDate)) throw new Error("Start date must be YYYY-MM-DD");
  const db = await readyDb();
  if (!db) throw new Error("Database unavailable");
  await db
    .insert(bellyResetSettings)
    .values({ id: 1, startDate })
    .onDuplicateKeyUpdate({ set: { startDate } });
  return startDate;
}

async function mergeSubscriberTags(db: Db, email: string, firstName: string | null, tags: string[]) {
  const [existing] = await db.select().from(subscribers).where(eq(subscribers.email, email)).limit(1);
  if (existing) {
    const current = parseTags(existing.segments);
    const next = tagsForSignup({ existing: [...current, ...tags] });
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
    segments: JSON.stringify(tagsForSignup({ existing: tags })),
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
  });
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

export async function signupBellyReset(opts: {
  email: string;
  firstName?: string | null;
  bellyType?: string | null;
}): Promise<{ claimToken: string; startDate: string; bellyType: BellyType | null }> {
  const db = await readyDb();
  if (!db) throw new Error("We couldn't save your signup. Please try again.");

  const email = normEmail(opts.email);
  const firstName = opts.firstName?.trim() || null;
  const bellyType = parseBellyType(opts.bellyType);
  const startDate = await getBellyResetStartDate(db);

  const [existing] = await db
    .select()
    .from(bellyResetSignups)
    .where(eq(bellyResetSignups.email, email))
    .limit(1);

  let signupId: number;
  let claimToken: string;
  let storedType: BellyType | null = bellyType;

  if (existing) {
    signupId = existing.id;
    claimToken = existing.claimToken;
    storedType = parseBellyType(existing.bellyType) ?? bellyType;
    const tags = tagsForSignup({
      bellyType: storedType,
      existing: parseTags(existing.tagsJson),
      fiveForFive: isFiveForFive(parseCheckins(existing.checkinsJson)),
    });
    await db
      .update(bellyResetSignups)
      .set({
        firstName: firstName || existing.firstName,
        bellyType: storedType,
        tagsJson: JSON.stringify(tags),
      })
      .where(eq(bellyResetSignups.id, existing.id));
    await mergeSubscriberTags(db, email, firstName, tags);
  } else {
    claimToken = newClaimToken();
    const tags = tagsForSignup({ bellyType });
    const inserted = await db
      .insert(bellyResetSignups)
      .values({
        email,
        firstName,
        bellyType,
        tagsJson: JSON.stringify(tags),
        checkinsJson: JSON.stringify(emptyCheckins()),
        claimToken,
      })
      .$returningId();
    signupId = inserted[0]?.id;
    if (!signupId) throw new Error("We couldn't save your signup. Please try again.");
    await mergeSubscriberTags(db, email, firstName, tags);
  }

  // Day 0 only for this signup. Deploy never enrolls the existing list.
  await sendBellyResetStep({
    signupId,
    email,
    firstName,
    bellyType: storedType,
    step: 0,
    startDate,
  });

  const today = todayMountainDateStr();
  const signupDate = existing
    ? dateToMountainDateStr(new Date(existing.createdAt))
    : today;
  const due = dueBellyResetSteps({
    today,
    startDate,
    signupDate,
    sentSteps: await sentStepsFor(db, signupId),
  });
  for (const step of due) {
    await sendBellyResetStep({
      signupId,
      email,
      firstName,
      bellyType: storedType,
      step,
      startDate,
    });
  }

  return { claimToken, startDate, bellyType: storedType };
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
  if (!row) throw new Error("Signup not found");

  const checkins = parseCheckins(opts.checkins);
  const fiveForFive = isFiveForFive(checkins);
  const bellyType = parseBellyType(row.bellyType);
  const tags = tagsForSignup({
    bellyType,
    existing: parseTags(row.tagsJson),
    fiveForFive,
  });
  await db
    .update(bellyResetSignups)
    .set({
      checkinsJson: JSON.stringify(checkins),
      scoreDay1: checkins.scoreDay1,
      scoreDay5: checkins.scoreDay5,
      tagsJson: JSON.stringify(tags),
    })
    .where(eq(bellyResetSignups.id, row.id));
  await mergeSubscriberTags(db, email, row.firstName, tags);
  return { tags, fiveForFive };
}

export async function listBellyResetSignups() {
  const db = await readyDb();
  if (!db) return [];
  const rows = await db.select().from(bellyResetSignups).orderBy(desc(bellyResetSignups.createdAt));
  return rows.map((row) => ({
    id: row.id,
    email: row.email,
    firstName: row.firstName,
    bellyType: parseBellyType(row.bellyType),
    tags: parseTags(row.tagsJson),
    checkins: parseCheckins(row.checkinsJson),
    scoreDay1: row.scoreDay1,
    scoreDay5: row.scoreDay5,
    fiveForFive: isFiveForFive(parseCheckins(row.checkinsJson)),
    createdAt: row.createdAt,
  }));
}

/** Send due Day 1–5 emails to people who signed up. Never walks the general contact list. */
export async function processBellyResetEmails(): Promise<{ sent: number }> {
  const db = await readyDb();
  if (!db) return { sent: 0 };
  const startDate = await getBellyResetStartDate(db);
  const today = todayMountainDateStr();
  const signups = await db.select().from(bellyResetSignups);
  let sent = 0;
  for (const row of signups) {
    const signupDate = dateToMountainDateStr(new Date(row.createdAt));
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
      });
      if (ok) sent += 1;
    }
  }
  return { sent };
}
