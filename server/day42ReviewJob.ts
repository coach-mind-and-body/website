import { eq } from "drizzle-orm";
import {
  day42ReviewSends,
  enrollments,
  siteSettings,
  users,
} from "../drizzle/schema";
import { getDb } from "./db";
import {
  DAY42_ENABLED_AT_KEY,
  DAY42_ENABLED_KEY,
  isDay42AutomationEnabled,
} from "./alumniContinuity";
import { buildDay42ReviewEmail, isDay42Eligible, parseEnabledAt } from "./day42Review";
import { sendTransactionalEmail } from "./notifications";

async function readSetting(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  key: string
): Promise<string | null> {
  const rows = await db.select().from(siteSettings).where(eq(siteSettings.key, key)).limit(1);
  return rows[0]?.value ?? null;
}

export async function processDay42ReviewEmails(now = new Date()): Promise<{
  enabled: boolean;
  sent: number;
  skipped: number;
}> {
  const db = await getDb();
  if (!db) return { enabled: false, sent: 0, skipped: 0 };

  const enabled = isDay42AutomationEnabled(await readSetting(db, DAY42_ENABLED_KEY));
  if (!enabled) return { enabled: false, sent: 0, skipped: 0 };

  const enabledAt = parseEnabledAt(await readSetting(db, DAY42_ENABLED_AT_KEY));
  const rows = await db
    .select({
      enrollmentId: enrollments.id,
      userId: enrollments.userId,
      status: enrollments.status,
      enrolledAt: enrollments.enrolledAt,
      completedAt: enrollments.completedAt,
      email: users.email,
      name: users.name,
    })
    .from(enrollments)
    .innerJoin(users, eq(users.id, enrollments.userId))
    .where(eq(enrollments.program, "reclaim"));

  let sent = 0;
  let skipped = 0;

  for (const row of rows) {
    const existing = await db
      .select({ id: day42ReviewSends.id })
      .from(day42ReviewSends)
      .where(eq(day42ReviewSends.enrollmentId, row.enrollmentId))
      .limit(1);
    const alreadySent = existing.length > 0;
    const eligible = isDay42Eligible({
      program: "reclaim",
      status: row.status,
      enrolledAt: row.enrolledAt,
      completedAt: row.completedAt,
      enabled,
      enabledAt,
      alreadySent,
      now,
    });
    if (!eligible || !row.email) {
      skipped += 1;
      continue;
    }

    const firstName = (row.name ?? "").trim().split(/\s+/)[0] || "friend";
    const email = buildDay42ReviewEmail(firstName);
    const ok = await sendTransactionalEmail({
      to: row.email,
      toName: row.name || firstName,
      subject: email.subject,
      htmlBody: email.html,
      textBody: email.text,
    });
    if (!ok) {
      skipped += 1;
      continue;
    }

    try {
      await db.insert(day42ReviewSends).values({
        enrollmentId: row.enrollmentId,
        userId: row.userId,
        email: row.email,
      });
      sent += 1;
    } catch (err) {
      // Unique enrollmentId: another process already recorded this send.
      console.warn("[Day-42] Dedupe insert skipped:", err);
      skipped += 1;
    }
  }

  if (sent > 0) {
    console.log(`[Day-42] Sent ${sent} graduation review emails`);
  }
  return { enabled: true, sent, skipped };
}

export async function day42SendExists(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  enrollmentId: number
): Promise<boolean> {
  const rows = await db
    .select({ id: day42ReviewSends.id })
    .from(day42ReviewSends)
    .where(eq(day42ReviewSends.enrollmentId, enrollmentId))
    .limit(1);
  return rows.length > 0;
}
