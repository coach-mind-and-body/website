import { createHmac, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import type { getDb } from "./db";
import { seasonalCampaignDays, seasonalCampaigns, seasonalCampaignSignups, type SeasonalCampaignSignup } from "../drizzle/schema";
import {
  PRIVATE_GIFT_PREFIX,
  REPO_GIFT_PREFIX,
  buildDayViews,
  summarizeCampaign,
  type CampaignDayRow,
  type CampaignCalendarData,
  type CampaignRow,
} from "@shared/campaigns";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

/** How long a gift download link works once it has been handed out. */
export const GIFT_LINK_TTL_MS = 6 * 60 * 60 * 1000;
export const SIGNUP_COOKIE_MAX_AGE = 60 * 60 * 24 * 400;

export function signupCookieName(campaignId: number): string {
  return `mbr_cmp_${campaignId}`;
}

function hmac(secret: string, payload: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

function requireSecret(secret: string): string {
  if (!secret) throw new Error("JWT_SECRET is required to sign campaign cookies and links.");
  return secret;
}

// ── Signup cookie ─────────────────────────────────────────────────────────

export function signSignupCookie(secret: string, campaignId: number, signupId: number): string {
  return `${signupId}.${hmac(requireSecret(secret), `signup:${campaignId}:${signupId}`)}`;
}

export function verifySignupCookie(secret: string, campaignId: number, value: string | undefined | null): number | null {
  if (!secret || !value) return null;
  const [idRaw, sig] = value.split(".");
  const id = Number(idRaw);
  if (!Number.isInteger(id) || id <= 0 || !sig) return null;
  return safeEqual(sig, hmac(secret, `signup:${campaignId}:${id}`)) ? id : null;
}

export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

// ── Gift links ────────────────────────────────────────────────────────────

/** signupId 0 = admin preview link (the download route then requires an admin session). */
/**
 * Signed gift link. With a file name the link ends in it (".../The-Party-Plate-Map.pdf?..."),
 * so phones and browsers know the file type and name it nicely when saved. The name is only
 * a label: the signature covers the day, the signup and the expiry, not the name.
 */
export function signGiftLink(secret: string, dayId: number, signupId: number, now: Date, fileName?: string): string {
  const exp = now.getTime() + GIFT_LINK_TTL_MS;
  const t = hmac(requireSecret(secret), `gift:${dayId}:${signupId}:${exp}`);
  const path = fileName ? `/api/campaign-gift/${encodeURIComponent(fileName)}` : "/api/campaign-gift";
  return `${path}?d=${dayId}&s=${signupId}&e=${exp}&t=${t}`;
}

/** "The Party Plate Map" + "repo:.../Day 01 - The Party Plate Map.pdf" -> "The-Party-Plate-Map.pdf". */
export function giftFileName(day: { title: string | null; giftUrl: string | null }): string | undefined {
  if (!day.giftUrl) return undefined;
  const path = day.giftUrl.replace(/^(repo|private):/, "").split("?")[0];
  const ext = (path.match(/\.([A-Za-z0-9]{1,5})$/)?.[1] ?? "").toLowerCase();
  if (!ext) return undefined;
  const base = (day.title ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
  return `${base || "gift"}.${ext}`;
}

export function verifyGiftLink(
  secret: string,
  params: URLSearchParams,
  now: Date
): { dayId: number; signupId: number } | null {
  const dayId = Number(params.get("d"));
  const signupId = Number(params.get("s"));
  const exp = Number(params.get("e"));
  const t = params.get("t") ?? "";
  if (!secret || !Number.isInteger(dayId) || dayId <= 0 || !Number.isInteger(signupId) || signupId < 0) return null;
  if (!Number.isFinite(exp) || exp < now.getTime()) return null;
  if (!safeEqual(t, hmac(secret, `gift:${dayId}:${signupId}:${exp}`))) return null;
  return { dayId, signupId };
}

// ── Files ─────────────────────────────────────────────────────────────────

const ASSET_ROOT = () => path.join(process.cwd(), "campaign-assets");

export async function readGiftFile(giftUrl: string): Promise<{ body: Buffer; contentType: string; filename: string } | null> {
  if (giftUrl.startsWith(REPO_GIFT_PREFIX)) {
    const rel = giftUrl.slice(REPO_GIFT_PREFIX.length);
    const root = ASSET_ROOT();
    const full = path.resolve(root, rel);
    if (!full.startsWith(root + path.sep)) return null; // no ../ escapes
    try {
      const body = await readFile(full);
      return { body, contentType: contentTypeFor(full), filename: path.basename(full) };
    } catch {
      return null;
    }
  }
  if (giftUrl.startsWith(PRIVATE_GIFT_PREFIX)) {
    const key = giftUrl.slice(PRIVATE_GIFT_PREFIX.length);
    const { privateStorageRead } = await import("./storage");
    const file = await privateStorageRead(key);
    if (!file) return null;
    return { ...file, filename: path.basename(key) };
  }
  return null;
}

function contentTypeFor(file: string): string {
  const ext = path.extname(file).toLowerCase();
  if (ext === ".pdf") return "application/pdf";
  if (ext === ".png") return "image/png";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".mp4") return "video/mp4";
  return "application/octet-stream";
}

// ── Loading ───────────────────────────────────────────────────────────────

export type LoadedCampaign = { campaign: CampaignRow; days: CampaignDayRow[] };

export async function loadCampaignBySlug(db: Db, slug: string): Promise<LoadedCampaign | null> {
  const [campaign] = await db.select().from(seasonalCampaigns).where(eq(seasonalCampaigns.slug, slug)).limit(1);
  if (!campaign) return null;
  const days = await db.select().from(seasonalCampaignDays).where(eq(seasonalCampaignDays.campaignId, campaign.id));
  return { campaign: campaign as CampaignRow, days: days as CampaignDayRow[] };
}

export async function loadCampaignById(db: Db, id: number): Promise<LoadedCampaign | null> {
  const [campaign] = await db.select().from(seasonalCampaigns).where(eq(seasonalCampaigns.id, id)).limit(1);
  if (!campaign) return null;
  const days = await db.select().from(seasonalCampaignDays).where(eq(seasonalCampaignDays.campaignId, campaign.id));
  return { campaign: campaign as CampaignRow, days: days as CampaignDayRow[] };
}

export async function findSignup(
  db: Db,
  campaignId: number,
  who: { signupId?: number | null; userId?: number | null; email?: string | null }
): Promise<SeasonalCampaignSignup | null> {
  if (who.signupId) {
    const [row] = await db
      .select()
      .from(seasonalCampaignSignups)
      .where(and(eq(seasonalCampaignSignups.id, who.signupId), eq(seasonalCampaignSignups.campaignId, campaignId)))
      .limit(1);
    if (row) return row;
  }
  const email = who.email?.trim().toLowerCase();
  if (email) {
    const [row] = await db
      .select()
      .from(seasonalCampaignSignups)
      .where(and(eq(seasonalCampaignSignups.campaignId, campaignId), eq(seasonalCampaignSignups.email, email)))
      .limit(1);
    if (row) return row;
  }
  return null;
}

export type CampaignCalendar = CampaignCalendarData;

export function calendarFor(
  loaded: LoadedCampaign,
  signup: Pick<SeasonalCampaignSignup, "id" | "firstName"> | null,
  now: Date,
  secret: string
): CampaignCalendar {
  const signupId = signup?.id ?? null;
  return {
    campaign: summarizeCampaign(loaded.campaign, loaded.days, now),
    signedUp: !!signup,
    firstName: signup?.firstName ?? null,
    days: buildDayViews(loaded.campaign, loaded.days, {
      now,
      signedUp: !!signup,
      privateGiftLink: (day) => (signupId ? signGiftLink(secret, day.id, signupId, now, giftFileName(day)) : null),
    }),
  };
}

// ── Download route ────────────────────────────────────────────────────────

/**
 * GET /api/campaign-gift: streams a protected gift file. Re-checks the signed
 * link, the signup and the unlock time on every request, so an old or copied
 * link can never open a day early.
 */
export async function handleCampaignGiftRequest(req: Request, now = new Date()): Promise<Response> {
  const { ENV } = await import("./_core/env");
  const { getDb } = await import("./db");
  const { isDayUnlocked } = await import("@shared/campaigns");
  const deny = (status: number, msg: string) =>
    new Response(msg, { status, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });

  const link = verifyGiftLink(ENV.cookieSecret, new URL(req.url).searchParams, now);
  if (!link) return deny(403, "This gift link has expired. Go back to the calendar and tap the gift again.");
  const db = await getDb();
  if (!db) return deny(503, "Please try again in a minute.");

  const [day] = await db.select().from(seasonalCampaignDays).where(eq(seasonalCampaignDays.id, link.dayId)).limit(1);
  if (!day?.giftUrl) return deny(404, "Gift not found.");
  const [campaign] = await db.select().from(seasonalCampaigns).where(eq(seasonalCampaigns.id, day.campaignId)).limit(1);
  if (!campaign) return deny(404, "Gift not found.");

  if (link.signupId === 0) {
    // Admin preview link: only an admin session may use it.
    const { sdk } = await import("./_core/sdk");
    const user = await sdk.authenticateNextRequest(req).catch(() => null);
    if (user?.role !== "admin") return deny(403, "Admins only.");
  } else {
    if (!campaign.isActive) return deny(403, "This calendar is closed.");
    const signup = await findSignup(db, campaign.id, { signupId: link.signupId });
    if (!signup) return deny(403, "Sign up on the calendar page to open your gifts.");
    if (!isDayUnlocked(campaign as CampaignRow, day.dayNumber, now)) return deny(403, "This gift isn't open yet.");
  }

  const file = await readGiftFile(day.giftUrl);
  if (!file) return deny(404, "Gift file not found.");
  return new Response(new Uint8Array(file.body), {
    status: 200,
    headers: {
      "Content-Type": file.contentType,
      "Content-Disposition": `inline; filename="${file.filename.replace(/[^\w .-]/g, "")}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
