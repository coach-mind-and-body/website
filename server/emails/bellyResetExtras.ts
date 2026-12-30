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

export { REMARKETING_STEP_COUNT } from "@shared/bellyResetRemarketing";
