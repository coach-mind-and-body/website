/**
 * Seasonal "open something" campaigns (12 Days of Christmas, Easter, etc.).
 *
 * Unlock rules live here as pure functions so the server, the tests and the
 * admin preview all use exactly the same logic. The browser and the iOS app
 * never decide what is unlocked: they only render what the server sends.
 */

export const CAMPAIGN_GIFT_TYPES = ["pdf", "recipe", "video", "link", "text"] as const;
export type CampaignGiftType = (typeof CAMPAIGN_GIFT_TYPES)[number];

export const DEFAULT_CAMPAIGN_TIMEZONE = "America/Denver";

/** Gift files uploaded in admin live in the private bucket; the DB stores this prefix + key. */
export const PRIVATE_GIFT_PREFIX = "private:";
/** Gift files shipped with the site in campaign-assets/ (never in public/). */
export const REPO_GIFT_PREFIX = "repo:";

/** The app shows a campaign this many days before Day 1 (countdown) and after the last day. */
export const APP_LEAD_DAYS = 7;
export const APP_TAIL_DAYS = 7;

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isCampaignSlug(value: string): boolean {
  return value.length >= 3 && value.length <= 80 && SLUG_RE.test(value);
}

export type CampaignRow = {
  id: number;
  slug: string;
  title: string;
  subtitle: string | null;
  theme: string;
  startDate: string; // YYYY-MM-DD in the campaign's timezone
  timezone: string;
  isActive: boolean;
  /** Daily app push at 7 AM on each gift day. Missing means on. */
  pushEnabled?: boolean | null;
};

export type CampaignDayRow = {
  id: number;
  campaignId: number;
  dayNumber: number;
  title: string;
  teaser: string | null;
  description: string | null;
  giftType: CampaignGiftType;
  giftUrl: string | null;
  recipeBody: string | null;
  imageUrl: string | null;
  isBonus: boolean;
  /** Optional wording for that morning's app push. Blank uses the default. */
  pushMessage?: string | null;
};

export type CampaignStatus = "upcoming" | "live" | "ended";

export type CampaignSummary = {
  slug: string;
  title: string;
  subtitle: string | null;
  theme: string;
  timezone: string;
  startDate: string;
  dayCount: number;
  startsAt: string; // ISO
  endsAt: string; // ISO, midnight after the last day
  status: CampaignStatus;
};

/** What a locked door looks like. Deliberately has no title, gift or file fields. */
export type LockedDayView = {
  dayNumber: number;
  isBonus: boolean;
  unlocked: false;
  unlockAt: string;
  teaser: string;
};

export type UnlockedDayView = {
  dayNumber: number;
  isBonus: boolean;
  unlocked: true;
  unlockAt: string;
  teaser: string;
  title: string;
  description: string | null;
  giftType: CampaignGiftType;
  /** External link, or a short-lived signed path for a private file. */
  giftUrl: string | null;
  recipeBody: string | null;
  imageUrl: string | null;
};

export type CampaignDayView = LockedDayView | UnlockedDayView;

// ── Time ──────────────────────────────────────────────────────────────────

function partsInZone(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour") % 24, minute: get("minute"), second: get("second") };
}

/** Add whole days to a YYYY-MM-DD string (calendar math, no timezone involved). */
export function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

/** The UTC instant of 12:00 AM on `dateStr` in `timeZone` (DST-safe). */
export function zonedMidnightUtc(dateStr: string, timeZone: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  const target = Date.UTC(y, m - 1, d, 0, 0, 0);
  let guess = new Date(target);
  for (let i = 0; i < 4; i++) {
    const p = partsInZone(guess, timeZone);
    const shown = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    const diff = target - shown;
    if (diff === 0) break;
    guess = new Date(guess.getTime() + diff);
  }
  return guess;
}

/** Today's calendar date (YYYY-MM-DD) in `timeZone`. */
export function dateStrInZone(now: Date, timeZone: string): string {
  const p = partsInZone(now, timeZone);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/** Day N unlocks at 12:00 AM (campaign timezone) on startDate + (N - 1). */
export function dayUnlockAt(campaign: Pick<CampaignRow, "startDate" | "timezone">, dayNumber: number): Date {
  return zonedMidnightUtc(addDaysToDateStr(campaign.startDate, dayNumber - 1), campaign.timezone);
}

export function campaignDayCount(days: Pick<CampaignDayRow, "isBonus" | "dayNumber">[]): number {
  const regular = days.filter((d) => !d.isBonus).map((d) => d.dayNumber);
  return regular.length ? Math.max(...regular) : 0;
}

export function campaignWindow(campaign: Pick<CampaignRow, "startDate" | "timezone">, dayCount: number) {
  const startsAt = dayUnlockAt(campaign, 1);
  const endsAt = dayUnlockAt(campaign, Math.max(dayCount, 1) + 1);
  return { startsAt, endsAt };
}

export function campaignStatus(
  campaign: Pick<CampaignRow, "startDate" | "timezone">,
  dayCount: number,
  now: Date
): CampaignStatus {
  const { startsAt, endsAt } = campaignWindow(campaign, dayCount);
  if (now < startsAt) return "upcoming";
  if (now >= endsAt) return "ended";
  return "live";
}

export function summarizeCampaign(campaign: CampaignRow, days: CampaignDayRow[], now: Date): CampaignSummary {
  const dayCount = campaignDayCount(days);
  const { startsAt, endsAt } = campaignWindow(campaign, dayCount);
  return {
    slug: campaign.slug,
    title: campaign.title,
    subtitle: campaign.subtitle,
    theme: campaign.theme,
    timezone: campaign.timezone,
    startDate: campaign.startDate,
    dayCount,
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    status: campaignStatus(campaign, dayCount, now),
  };
}

/** Whether the app should show this campaign right now (countdown before, afterglow after). */
export function isInAppWindow(campaign: CampaignRow, days: CampaignDayRow[], now: Date): boolean {
  if (!campaign.isActive) return false;
  const { startsAt, endsAt } = campaignWindow(campaign, campaignDayCount(days));
  const lead = APP_LEAD_DAYS * 86_400_000;
  const tail = APP_TAIL_DAYS * 86_400_000;
  return now.getTime() >= startsAt.getTime() - lead && now.getTime() < endsAt.getTime() + tail;
}

// ── Views ─────────────────────────────────────────────────────────────────

export function defaultTeaser(day: Pick<CampaignDayRow, "dayNumber" | "isBonus">): string {
  return day.isBonus ? "A bonus gift" : `Day ${day.dayNumber}`;
}

/** A file the server must stream itself (private bucket or campaign-assets/), never a public link. */
export function isPrivateGift(giftUrl: string | null | undefined): giftUrl is string {
  return !!giftUrl && (giftUrl.startsWith(PRIVATE_GIFT_PREFIX) || giftUrl.startsWith(REPO_GIFT_PREFIX));
}

export type BuildViewOptions = {
  now: Date;
  /** Only people who signed up ever see gift content. */
  signedUp: boolean;
  /** Turns a private file into a short-lived link. Only called for unlocked days. */
  privateGiftLink: (day: CampaignDayRow) => string | null;
};

/**
 * Build the calendar for one person. Locked days (or anyone who has not signed
 * up) get only day number, teaser and unlock time. Bonus items are a surprise:
 * until they unlock they are left out completely, not even shown as locked.
 * This is the ONLY place that decides what leaves the server.
 */
export function buildDayViews(campaign: CampaignRow, days: CampaignDayRow[], opts: BuildViewOptions): CampaignDayView[] {
  const sorted = [...days].sort((a, b) => a.dayNumber - b.dayNumber || Number(a.isBonus) - Number(b.isBonus));
  const views: CampaignDayView[] = [];
  for (const day of sorted) {
    const unlockAt = dayUnlockAt(campaign, day.dayNumber);
    const teaser = day.teaser?.trim() || defaultTeaser(day);
    const open = opts.signedUp && opts.now.getTime() >= unlockAt.getTime();
    if (!open) {
      if (day.isBonus) continue;
      views.push({ dayNumber: day.dayNumber, isBonus: false, unlocked: false, unlockAt: unlockAt.toISOString(), teaser });
      continue;
    }
    const giftUrl = isPrivateGift(day.giftUrl) ? opts.privateGiftLink(day) : day.giftUrl || null;
    views.push({
      dayNumber: day.dayNumber,
      isBonus: day.isBonus,
      unlocked: true,
      unlockAt: unlockAt.toISOString(),
      teaser,
      title: day.title,
      description: day.description,
      giftType: day.giftType,
      giftUrl,
      recipeBody: day.recipeBody,
      imageUrl: day.imageUrl,
    });
  }
  return views;
}

export function isDayUnlocked(campaign: Pick<CampaignRow, "startDate" | "timezone">, dayNumber: number, now: Date): boolean {
  return now.getTime() >= dayUnlockAt(campaign, dayNumber).getTime();
}

export const CHRISTMAS_SLUG = "12-days-of-christmas";

/** Everything a campaign page or the app needs for one person. */
export type CampaignCalendarData = {
  campaign: CampaignSummary;
  signedUp: boolean;
  firstName: string | null;
  days: CampaignDayView[];
};

// ── Calendar reminders ("Mark your calendar") ─────────────────────────────

/** Daily reminder time, as hours after the midnight unlock (7:00 AM local). */
export const REMINDER_HOURS_AFTER_UNLOCK = 7;
const REMINDER_MINUTES = 15;

export type ReminderPlan = { firstDay: number; count: number; start: Date; end: Date };

/** Reminders for the days that haven't opened yet. Null once the last day has opened. */
export function reminderPlan(data: Pick<CampaignCalendarData, "campaign" | "days">): ReminderPlan | null {
  const next = data.days.filter((d) => !d.unlocked && !d.isBonus).sort((a, b) => a.dayNumber - b.dayNumber)[0];
  const firstDay = next ? next.dayNumber : null;
  if (!next || firstDay === null) return null;
  const count = data.campaign.dayCount - firstDay + 1;
  if (count < 1) return null;
  const start = new Date(new Date(next.unlockAt).getTime() + REMINDER_HOURS_AFTER_UNLOCK * 3_600_000);
  return { firstDay, count, start, end: new Date(start.getTime() + REMINDER_MINUTES * 60_000) };
}

function icsStamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function reminderText(title: string, pageUrl: string) {
  return {
    summary: `🎁 Open today's gift: ${title}`,
    description: `A new gift unwraps today. Open your calendar: ${pageUrl}`,
  };
}

export function googleCalendarUrl(title: string, pageUrl: string, plan: ReminderPlan): string {
  const { summary, description } = reminderText(title, pageUrl);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: summary,
    dates: `${icsStamp(plan.start)}/${icsStamp(plan.end)}`,
    details: description,
    location: pageUrl,
    recur: `RRULE:FREQ=DAILY;COUNT=${plan.count}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function icsEscape(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

/** One repeating event with a reminder, for Apple Calendar, Outlook and anything that reads .ics. */
export function buildReminderIcs(slug: string, title: string, pageUrl: string, plan: ReminderPlan, now: Date): string {
  const { summary, description } = reminderText(title, pageUrl);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Mind and Body Reset//Gift Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${slug}-day${plan.firstDay}-reminders@mindandbodyresetcoach.com`,
    `DTSTAMP:${icsStamp(now)}`,
    `DTSTART:${icsStamp(plan.start)}`,
    `DTEND:${icsStamp(plan.end)}`,
    `RRULE:FREQ=DAILY;COUNT=${plan.count}`,
    `SUMMARY:${icsEscape(summary)}`,
    `DESCRIPTION:${icsEscape(description)}`,
    `URL:${pageUrl}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsEscape(summary)}`,
    "TRIGGER:PT0M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

// ---------- Email deep links + daily app push ----------

/** Links in emails: opens the app on that day if installed, otherwise the web page. */
export function campaignDayPath(slug: string, dayNumber: number): string {
  return `/${slug}/day/${dayNumber}`;
}

/** The app push goes out this many hours after midnight on each gift day (7 AM). */
export const PUSH_HOURS_AFTER_UNLOCK = REMINDER_HOURS_AFTER_UNLOCK;
/** If the server was down at 7 AM, still send until this many hours after. */
export const PUSH_GRACE_HOURS = 4;

export type CampaignPush = {
  dayNumber: number;
  title: string;
  body: string;
  path: string;
};

export function defaultPushText(
  campaign: Pick<CampaignRow, "title">,
  day: Pick<CampaignDayRow, "dayNumber" | "title">,
  dayCount: number
): { title: string; body: string } {
  if (day.dayNumber >= dayCount) {
    // Only sent once everything is open, so the bonus can be hinted at here.
    return {
      title: "🎄 Merry Christmas! Your last gift is open",
      body: `Day ${day.dayNumber}: ${day.title}, plus one more surprise. Tap to unwrap.`,
    };
  }
  return {
    title: `🎁 Day ${day.dayNumber} is ready to unwrap`,
    body: `${day.title}. Tap to open today's gift from ${campaign.title}.`,
  };
}

/** Which day's push is due right now, if any. Bonus rows never get their own push. */
export function campaignPushDue(campaign: CampaignRow, days: CampaignDayRow[], now: Date): CampaignPush | null {
  if (!campaign.isActive || campaign.pushEnabled === false) return null;
  const regular = days.filter((d) => !d.isBonus);
  const dayCount = campaignDayCount(days);
  for (const day of regular) {
    const sendAt = dayUnlockAt(campaign, day.dayNumber).getTime() + PUSH_HOURS_AFTER_UNLOCK * 3_600_000;
    const t = now.getTime();
    if (t >= sendAt && t < sendAt + PUSH_GRACE_HOURS * 3_600_000) {
      const fallback = defaultPushText(campaign, day, dayCount);
      const custom = day.pushMessage?.trim();
      return {
        dayNumber: day.dayNumber,
        title: fallback.title,
        body: custom || fallback.body,
        path: campaignDayPath(campaign.slug, day.dayNumber),
      };
    }
  }
  return null;
}
