import { eq, sql } from "drizzle-orm";
import { campaignPushDue, type CampaignPush, type CampaignRow } from "@shared/campaigns";
import { apnsDeviceTokens, seasonalCampaignPushRuns, seasonalCampaigns } from "../drizzle/schema";
import { apnsConfigFromEnv, sendApnsAlerts, type ApnsConfig, type ApnsData, type ApnsSendResult } from "./apns";
import { deleteDeviceTokens, tokensForUser } from "./apnsDevices";
import { loadCampaignById } from "./campaigns";
import { getDb } from "./db";
import { NOTIFICATION_CATEGORY } from "./notificationCategories";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

type SendFn = (input: {
  config: ApnsConfig | null;
  tokens: string[];
  alert: { title: string; body: string };
  data: ApnsData;
}) => Promise<ApnsSendResult>;

export function campaignPushData(push: Pick<CampaignPush, "dayNumber" | "path">): ApnsData {
  return {
    tab: "gifts",
    url: push.path,
    category: NOTIFICATION_CATEGORY.seasonalGift,
    giftDay: push.dayNumber,
  };
}

function isDuplicateKey(err: unknown): boolean {
  const e = err as { message?: string; code?: string; cause?: { message?: string; code?: string } };
  const text = `${e?.message ?? ""}${e?.code ?? ""}${e?.cause?.message ?? ""}${e?.cause?.code ?? ""}`;
  return text.includes("ER_DUP_ENTRY") || text.includes("Duplicate entry");
}

/** Every iPhone that has the app and allowed notifications. */
async function allAppTokens(db: Db): Promise<string[]> {
  const rows = await db.select({ token: apnsDeviceTokens.token }).from(apnsDeviceTokens);
  return rows.map((r) => r.token);
}

export type CampaignPushResult = { campaignId: number; dayNumber: number; sent: number; failed: number; skipped?: string };

/**
 * Sends each live campaign's morning push once per day (7 AM in the campaign's time zone,
 * with a few hours' grace after a restart). A unique row per campaign day is the lock, so
 * several server processes or restarts never double-send.
 */
export async function processCampaignPushes(
  options: { now?: Date; db?: Db | null; send?: SendFn; config?: ApnsConfig | null; tokens?: () => Promise<string[]>; forget?: (tokens: string[]) => Promise<void> } = {}
): Promise<CampaignPushResult[]> {
  const db = options.db === undefined ? await getDb() : options.db;
  if (!db) return [];
  const now = options.now ?? new Date();
  const results: CampaignPushResult[] = [];

  const active = await db.select({ id: seasonalCampaigns.id }).from(seasonalCampaigns).where(eq(seasonalCampaigns.isActive, true));
  for (const { id } of active) {
    const loaded = await loadCampaignById(db, id);
    if (!loaded) continue;
    const due = campaignPushDue(loaded.campaign as CampaignRow, loaded.days, now);
    if (!due) continue;

    try {
      await db.insert(seasonalCampaignPushRuns).values({ campaignId: id, dayNumber: due.dayNumber, sentCount: 0 });
    } catch (err) {
      if (isDuplicateKey(err)) continue; // already sent today
      throw err;
    }

    const tokens = await (options.tokens ?? (() => allAppTokens(db)))();
    const send = options.send ?? sendApnsAlerts;
    const config = options.config === undefined ? apnsConfigFromEnv() : options.config;
    const result = await send({ config, tokens, alert: { title: due.title, body: due.body }, data: campaignPushData(due) });
    if (result.removed.length) await (options.forget ?? deleteDeviceTokens)(result.removed);
    await db
      .update(seasonalCampaignPushRuns)
      .set({ sentCount: result.sent })
      .where(sql`${seasonalCampaignPushRuns.campaignId} = ${id} AND ${seasonalCampaignPushRuns.dayNumber} = ${due.dayNumber}`);
    console.log(`[Campaign Push] ${loaded.campaign.slug} day ${due.dayNumber}: sent ${result.sent}, failed ${result.failed}`);
    results.push({ campaignId: id, dayNumber: due.dayNumber, sent: result.sent, failed: result.failed, skipped: result.skipped ? "no APNs config" : undefined });
  }
  return results;
}

/** Admin "send me a test": the exact push for that day, only to the admin's own phones. */
export async function sendCampaignTestPush(userId: number, push: CampaignPush): Promise<{ sent: number; devices: number }> {
  const tokens = await tokensForUser(userId);
  const result = await sendApnsAlerts({
    config: apnsConfigFromEnv(),
    tokens,
    alert: { title: push.title, body: push.body },
    data: campaignPushData(push),
  });
  if (result.removed.length) await deleteDeviceTokens(result.removed);
  return { sent: result.sent, devices: tokens.length };
}

const CHECK_INTERVAL_MS = 5 * 60_000;
const globalForPoller = globalThis as typeof globalThis & { __campaignPushPollerStarted?: boolean };

/** Checks every 5 minutes. Starts at most once per Node process. */
export function startCampaignPushPoller() {
  if (globalForPoller.__campaignPushPollerStarted) return;
  globalForPoller.__campaignPushPollerStarted = true;
  const tick = () => {
    processCampaignPushes().catch((err) => console.error("[Campaign Push] Error:", err));
  };
  setTimeout(tick, 30_000);
  setInterval(tick, CHECK_INTERVAL_MS);
}
