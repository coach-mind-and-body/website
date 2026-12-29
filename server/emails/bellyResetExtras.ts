import { SITE_URL } from "@shared/brand";
import { BELLY_RESET_PATH } from "@shared/bellyReset";
import { BELLY_RESET_PRICE_USD } from "@shared/programPricing";
import { buildNewsletterHtml } from "./newsletterShell";

const PAGE = `${SITE_URL}${BELLY_RESET_PATH}`;

export function buildRampUpEmail(opts: {
  firstName: string;
  dayIndex: number;
  subject: string;
  body: string;
  weekChallenge?: string | null;
}) {
  const html = buildNewsletterHtml({
    firstName: opts.firstName,
    previewText: opts.body.slice(0, 90),
    headline: `Ramp-up Day ${opts.dayIndex}`,
    subheadline: "Free 2-week ramp-up",
    bodyHtml: [
      `<p>${opts.body}</p>`,
      opts.weekChallenge ? `<p><strong>${opts.weekChallenge}</strong></p>` : "",
      `<p>When you are ready, the 5-Day Belly Reset is $${BELLY_RESET_PRICE_USD}: <a href="${PAGE}">mindandbodyresetcoach.com/belly-reset</a>.</p>`,
      `<p><em>This challenge is for education, not medical advice. Talk with your doctor before making big changes.</em></p>`,
    ].join("\n"),
    ctaLabel: `Join the $9.99 challenge`,
    ctaUrl: PAGE,
    signOffName: "LeeAnne & Sara",
  });
  return {
    subject: opts.subject,
    html,
    text: `${opts.body}\n\nJoin the $9.99 challenge: ${PAGE}\n`,
  };
}

const REMARKETING = [
  {
    subject: "A free 2-week ramp-up before the Belly Reset",
    preview: "You joined 12 Days of Christmas. Here's a gentle next step.",
    headline: "Start with two easy weeks",
    body: "You signed up for 12 Days of Christmas, so this note is just for you. The free ramp-up runs January 4–17, 2027: one small daily goal, plus an easy water week and a second easy week. Then the $9.99 5-Day Belly Reset starts January 18.",
  },
  {
    subject: "Water week is a kind place to begin",
    preview: "One glass with each meal. That's the whole assignment.",
    headline: "Small goals, on purpose",
    body: "The ramp-up is free. Drink your water. Keep it easy. If you want the 5-day challenge after that, it is $9.99 and hosted by LeeAnne Chapman and Sara Graham.",
  },
  {
    subject: "The $9.99 Belly Reset starts January 18",
    preview: "Five days. Daily 3. No shame, no restriction.",
    headline: "The challenge is open",
    body: "If the ramp-up felt doable, the 5-Day Belly Reset is the next small step. $9.99. January 18–22, 2027. Participate and post if you want to be entered in the prize drawings.",
  },
];

export function buildRemarketingEmail(opts: { firstName: string; step: number }) {
  const draft = REMARKETING[opts.step] ?? REMARKETING[0];
  const html = buildNewsletterHtml({
    firstName: opts.firstName,
    previewText: draft.preview,
    headline: draft.headline,
    bodyHtml: `<p>${draft.body}</p><p><a href="${PAGE}">mindandbodyresetcoach.com/belly-reset</a></p>`,
    ctaLabel: "See the ramp-up and challenge",
    ctaUrl: PAGE,
    signOffName: "LeeAnne & Sara",
  });
  return { subject: draft.subject, previewText: draft.preview, html, text: `${draft.body}\n${PAGE}\n` };
}

export const REMARKETING_STEP_COUNT = REMARKETING.length;
