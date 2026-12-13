import { BRAND, absoluteUrl } from "@shared/brand";
import {
  campaignDayCount,
  campaignStatus,
  dayUnlockAt,
  type CampaignDayRow,
  type CampaignRow,
} from "@shared/campaigns";
import { escapeHtml } from "../../lib/htmlEscape";
import { HOLIDAY_EMAIL_LOGO_BAR, HOLIDAY_EMAIL_LOGO_URL, HOLIDAY_EMAIL_LOGO_WIDTH } from "./holidayLogo";
import { buildNewsletterHtml } from "./newsletterShell";

/**
 * Sent once, right after someone signs up for a gift calendar on the website.
 * Welcomes them, says when the first gift opens (or that today's is already open)
 * and nudges them to get the app. Never mentions a surprise bonus day.
 */
export function getCampaignWelcomeEmail(input: {
  firstName?: string | null;
  campaign: CampaignRow;
  days: CampaignDayRow[];
  now?: Date;
}): { subject: string; html: string; text: string } {
  const { campaign, days } = input;
  const now = input.now ?? new Date();
  const name = input.firstName?.trim() || "friend";
  const title = campaign.title;
  const dayCount = campaignDayCount(days);
  const status = campaignStatus(campaign, dayCount, now);
  const christmas = campaign.theme === "christmas";
  const calendarUrl = absoluteUrl(`/${campaign.slug}`);
  const appUrl = BRAND.appStoreUrl;

  const tz = campaign.timezone;
  const first = dayUnlockAt(campaign, 1);
  const last = dayUnlockAt(campaign, Math.max(dayCount, 1));
  const firstLong = first.toLocaleDateString("en-US", { timeZone: tz, weekday: "long", month: "long", day: "numeric" });
  const fmtShort = (d: Date) => d.toLocaleDateString("en-US", { timeZone: tz, month: "short", day: "numeric" });
  const lastIsChristmas = last.toLocaleDateString("en-US", { timeZone: tz, month: "numeric", day: "numeric" }) === "12/25";
  const endLabel = lastIsChristmas ? "Christmas Day" : fmtShort(last);

  const t = escapeHtml(title);
  const whenLine =
    status === "upcoming"
      ? `Your first present unwraps <strong>${escapeHtml(firstLong)}</strong>, at midnight. Then a new one opens every morning until ${escapeHtml(endLabel)}: cheat sheets, scripts for the food pushers in your life, festive treats and simple tools to enjoy the season without the guilt.`
      : status === "live"
        ? `<strong>Today's gift is already open</strong>, and so is every gift before it. A new one unwraps every morning until ${escapeHtml(endLabel)}: cheat sheets, scripts for the food pushers in your life, festive treats and simple tools to enjoy the season without the guilt.`
        : `Every gift is open and waiting for you, so unwrap them at your own pace.`;

  const appButton = `<div style="text-align:center;margin:18px 0 8px;">
      <a href="${escapeHtml(appUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#1f7a5a;color:#ffffff;padding:12px 26px;border-radius:9999px;font-weight:700;font-size:15px;text-decoration:none;">Get the free iPhone app</a>
    </div>`;

  const bodyHtml = [
    `<p>Your <strong>${t}</strong> calendar is saved and waiting for you.</p>`,
    `<p>${whenLine}</p>`,
    `<p>Bookmark your calendar so it's easy to find each morning.</p>`,
    `<h3>On an iPhone? Get the app</h3>`,
    `<p>Download the free Mind and Body Reset app and your gift calendar lives right on your phone. You'll get a little nudge at 7 AM when each new present opens, and you can unwrap it in one tap.</p>`,
    `<p>When you open the app, tap <strong>Sign in with Apple</strong> (the quickest way, no password), or use Google or your email. If Apple asks, choose <strong>Share My Email</strong> so your gifts stay connected to you. Your gift calendar pops up right away, and it lives at the top of the Habits tab.</p>`,
    appButton,
    status === "upcoming" && christmas ? `<p>P.S. Day 1 is all about pie. Yes, really. 🥧</p>` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const subject = `Your ${title} calendar is ready 🎁`;
  const html = buildNewsletterHtml({
    firstName: name,
    previewText:
      status === "upcoming"
        ? `Your first gift unwraps ${firstLong}. Here's how to never miss one.`
        : "Today's gift is already open. Here's how to never miss one.",
    headline: "You're in! 🎁",
    subheadline: `${title} · ${fmtShort(first)} to ${endLabel}`,
    bodyHtml,
    ctaLabel: "Open my calendar",
    ctaUrl: calendarUrl,
    ...(christmas
      ? { logoUrl: HOLIDAY_EMAIL_LOGO_URL, logoWidth: Math.round(HOLIDAY_EMAIL_LOGO_WIDTH / 2), logoBarColor: HOLIDAY_EMAIL_LOGO_BAR }
      : {}),
  });

  const whenText =
    status === "upcoming"
      ? `Your first present unwraps ${firstLong}, at midnight. Then a new one opens every morning until ${endLabel}.`
      : status === "live"
        ? `Today's gift is already open, and so is every gift before it. A new one unwraps every morning until ${endLabel}.`
        : "Every gift is open and waiting for you.";
  const text = [
    `Hi ${name},`,
    `Your ${title} calendar is saved and waiting for you.`,
    whenText,
    `Open your calendar: ${calendarUrl}`,
    `On an iPhone? Get the free Mind and Body Reset app and you'll get a nudge at 7 AM when each new present opens: ${appUrl}`,
    "When you open the app, tap Sign in with Apple (the quickest way, no password), or use Google or your email. If Apple asks, choose Share My Email so your gifts stay connected to you. Your gift calendar pops up right away, and it lives at the top of the Habits tab.",
    status === "upcoming" && christmas ? "P.S. Day 1 is all about pie. Yes, really." : "",
    BRAND.coachName,
  ]
    .filter(Boolean)
    .join("\n\n");

  return { subject, html, text };
}

export function campaignWelcomeReasonLine(title: string): string {
  return `You're receiving this because you signed up for ${title} at mindandbodyresetcoach.com.`;
}
