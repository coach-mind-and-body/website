import { and, eq, inArray } from "drizzle-orm";
import webpush from "web-push";
import { pushShouldSend } from "@shared/challengeHub";
import { habitNotificationPrefs, pushSubscriptions, users } from "../drizzle/schema";
import { nowMountain, todayMountainDateStr } from "../lib/mountainTime";
import { apnsConfigFromEnv, sendApnsAlerts } from "./apns";
import { tokensForUser } from "./apnsDevices";
import { bellyResetRampSignups, bellyResetSignups } from "./bellyResetTables";
import { challengeGroupMembers, challengeHubPushJobs } from "./challengeHubTables";
import { getHubSettings, listDayContent } from "./challengeHub";
import { getDb } from "./db";
import { ensureChallengeHubSchema } from "./ensureChallengeHubSchema";
import { NOTIFICATION_CATEGORY } from "./notificationCategories";
import { sql } from "drizzle-orm";

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY ?? "";
if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails("mailto:info@coachmindandbody.com", VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
}

type Audience = "challenge" | "ramp" | "group";

async function emailsForAudience(audience: Audience, groupId?: number | null): Promise<string[]> {
  const db = await getDb();
  if (!db) return [];
  await ensureChallengeHubSchema(db);
  if (audience === "group" && groupId) {
    const rows = await db
      .select({ email: challengeGroupMembers.email })
      .from(challengeGroupMembers)
      .where(eq(challengeGroupMembers.groupId, groupId));
    return [...new Set(rows.map((row) => row.email.toLowerCase()))];
  }
  if (audience === "ramp") {
    const rows = await db.select({ email: bellyResetRampSignups.email }).from(bellyResetRampSignups);
    return [...new Set(rows.map((row) => row.email.toLowerCase()))];
  }
  const rows = await db.select({ email: bellyResetSignups.email, paidAt: bellyResetSignups.paidAt }).from(bellyResetSignups);
  return [...new Set(rows.filter((row) => row.paidAt).map((row) => row.email.toLowerCase()))];
}

export async function previewRecipientCount(audience: Audience, groupId?: number | null) {
  const emails = await emailsForAudience(audience, groupId);
  const db = await getDb();
  if (!db || emails.length === 0) return { recipients: 0, optedIn: 0 };
  const people = await db.select({ id: users.id, email: users.email }).from(users).where(inArray(users.email, emails));
  let optedIn = 0;
  for (const person of people) {
    const [prefs] = await db
      .select()
      .from(habitNotificationPrefs)
      .where(eq(habitNotificationPrefs.userId, person.id))
      .limit(1);
    if (prefs?.challengePushEnabled !== false) optedIn += 1;
  }
  return { recipients: people.length, optedIn };
}

async function claimRun(runKey: string): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  try {
    await db.execute(sql`
      INSERT INTO challenge_hub_push_runs (runKey, sentCount) VALUES (${runKey}, 0)
    `);
    return true;
  } catch (err) {
    const text = String(err);
    if (text.includes("Duplicate") || text.includes("ER_DUP_ENTRY")) return false;
    throw err;
  }
}

export async function notifyChallengeAudience(opts: {
  title: string;
  body: string;
  audience: Audience;
  groupId?: number | null;
  channelEnabled?: boolean;
  deployBoot?: boolean;
}) {
  const channelEnabled = opts.channelEnabled ?? true;
  if (
    !pushShouldSend({
      channelEnabled,
      memberChallengePushEnabled: true,
      due: true,
      alreadySent: false,
      deployBoot: opts.deployBoot,
    })
  ) {
    return { sent: 0 };
  }
  const db = await getDb();
  if (!db) return { sent: 0 };
  const emails = await emailsForAudience(opts.audience, opts.groupId);
  if (!emails.length) return { sent: 0 };
  const people = await db.select({ id: users.id, email: users.email }).from(users).where(inArray(users.email, emails));
  let sent = 0;
  const config = apnsConfigFromEnv();
  for (const person of people) {
    const [prefs] = await db
      .select()
      .from(habitNotificationPrefs)
      .where(eq(habitNotificationPrefs.userId, person.id))
      .limit(1);
    if (
      !pushShouldSend({
        channelEnabled: true,
        memberChallengePushEnabled: prefs?.challengePushEnabled !== false,
        due: true,
        alreadySent: false,
      })
    ) {
      continue;
    }
    const tokens = await tokensForUser(person.id);
    if (tokens.length) {
      await sendApnsAlerts({
        config,
        tokens,
        alert: { title: opts.title, body: opts.body },
        data: {
          tab: "challenge",
          url: "/habit-tracker?focus=belly-reset",
          category: NOTIFICATION_CATEGORY.challenge,
        },
      });
    }
    const subs = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, person.id));
    for (const sub of subs) {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify({
            title: opts.title,
            body: opts.body,
            url: "/habit-tracker?focus=belly-reset",
            category: NOTIFICATION_CATEGORY.challenge,
          })
        );
      } catch {
        // A dead subscription should not stop the rest of the send.
      }
    }
    sent += 1;
  }
  return { sent };
}

function timeMatches(hhmm: string, nowLocal = nowMountain()): boolean {
  const [hour, minute] = hhmm.split(":").map(Number);
  const h = Number(nowLocal.slice(11, 13));
  const m = Number(nowLocal.slice(14, 16));
  return h === hour && m >= minute && m <= minute + 2;
}

/** Called by the worker. Defaults are off, so a deploy sends nothing. */
export async function processChallengeHubPushes(opts?: { deployBoot?: boolean }) {
  if (opts?.deployBoot) return { sent: 0, skipped: true as const };
  const settings = await getHubSettings();
  const today = todayMountainDateStr();
  let sent = 0;

  if (settings.dailyReminderEnabled && timeMatches(settings.dailyReminderTime)) {
    const key = `daily:${today}`;
    if (await claimRun(key)) {
      const result = await notifyChallengeAudience({
        title: "Today with Lee Anne and Sara",
        body: "Your myth, your Daily 3, and the group are waiting for you.",
        audience: "challenge",
        channelEnabled: true,
      });
      sent += result.sent;
    }
  }

  if (settings.liveEventEnabled) {
    const days = await listDayContent();
    const live = days.find((day) => day.liveUrl && day.liveTime && !day.liveTime.includes("PLACEHOLDER"));
    if (live && timeMatches("12:45")) {
      const key = `live:${today}`;
      if (await claimRun(key)) {
        const result = await notifyChallengeAudience({
          title: "We’re going live soon",
          body: live.liveTime,
          audience: "challenge",
          channelEnabled: true,
        });
        sent += result.sent;
      }
    }
  }

  if (settings.scheduledPushEnabled) {
    const db = await getDb();
    if (db) {
      const jobs = await db
        .select()
        .from(challengeHubPushJobs)
        .where(and(eq(challengeHubPushJobs.status, "scheduled")));
      const now = Date.now();
      for (const job of jobs) {
        if (!job.sendAt || new Date(job.sendAt).getTime() > now) continue;
        const result = await notifyChallengeAudience({
          title: job.title,
          body: job.body,
          audience: (job.audience as Audience) || "challenge",
          groupId: job.groupId,
          channelEnabled: true,
        });
        await db
          .update(challengeHubPushJobs)
          .set({ status: "sent", sentCount: result.sent })
          .where(eq(challengeHubPushJobs.id, job.id));
        sent += result.sent;
      }
    }
  }

  return { sent, skipped: false as const };
}

export async function sendPushJobNow(jobId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await ensureChallengeHubSchema(db);
  const [job] = await db.select().from(challengeHubPushJobs).where(eq(challengeHubPushJobs.id, jobId)).limit(1);
  if (!job) throw new Error("Push not found");
  const result = await notifyChallengeAudience({
    title: job.title,
    body: job.body,
    audience: (job.audience as Audience) || "challenge",
    groupId: job.groupId,
    channelEnabled: true,
  });
  await db
    .update(challengeHubPushJobs)
    .set({ status: "sent", sentCount: result.sent })
    .where(eq(challengeHubPushJobs.id, job.id));
  return result;
}
