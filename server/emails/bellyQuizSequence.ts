import { ENV } from "../_core/env";
import { BRAND } from "@shared/brand";
import {
  BELLY_QUIZ_BRIDGE,
  BELLY_QUIZ_DISCLAIMER,
  BELLY_TYPE_PROFILES,
  bellyReportHref,
  bellyResetHref,
  isBellyTypeTag,
  type BellyTypeTag,
} from "@shared/bellyQuiz";

export type BellyQuizEmailContext = {
  bellyType?: string | null;
  resultToken?: string | null;
};

const FOREST = "#305927";
const GOLD = "#ca9c4e";
const CREAM = "#FDFBF7";

function publicUrl(path: string): string {
  const base = (ENV.appPublicUrl || BRAND.website).replace(/\/$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

function profileFor(tag: string | null | undefined) {
  const safe: BellyTypeTag = tag && isBellyTypeTag(tag) ? tag : "belly-perfectstorm";
  return BELLY_TYPE_PROFILES[safe];
}

function wrap(firstName: string, headline: string, body: string): string {
  return `
    <div style="font-family:'Nunito Sans',Arial,sans-serif;max-width:600px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
      <div style="background:${CREAM};padding:24px;text-align:center;border-bottom:1px solid #f0e8e4;">
        <img src="${publicUrl(BRAND.logoWideUrl)}" alt="${BRAND.name}" style="max-width:280px;height:auto;" />
      </div>
      <div style="background:${FOREST};padding:28px 30px;text-align:center;">
        <h1 style="margin:0;color:#fff;font-size:24px;font-weight:700;">${headline}</h1>
      </div>
      <div style="padding:36px 40px;color:#4a4a4a;font-size:16px;line-height:1.6;">
        <p>Hi ${firstName},</p>
        ${body}
        <p style="margin-top:32px;">With love,<br/><strong>${BRAND.coachFullName}</strong><br/><span style="color:#8a9a8a;font-size:13px;">${BRAND.name}</span></p>
        <p style="font-size:12px;color:#8a8078;">${BELLY_QUIZ_DISCLAIMER}</p>
      </div>
    </div>
  `;
}

function cta(href: string, label: string): string {
  return `<div style="text-align:center;margin:28px 0;"><a href="${href}" style="display:inline-block;background:${GOLD};color:white;padding:14px 36px;border-radius:9999px;text-decoration:none;font-size:16px;font-weight:700;">${label}</a></div>`;
}

export function getBellyQuizDay0Email(firstName: string, ctx: BellyQuizEmailContext = {}) {
  const profile = profileFor(ctx.bellyType);
  const reportUrl = ctx.resultToken ? publicUrl(bellyReportHref(ctx.resultToken)) : publicUrl("/belly-quiz");
  const steps = profile.firstSteps.map((step) => `<li style="margin:0 0 8px;">${step}</li>`).join("");
  return {
    subject: `Your Belly Type: ${profile.name}`,
    html: wrap(
      firstName,
      profile.name,
      `
        <p>${profile.headline}</p>
        <p>${profile.description}</p>
        <p><strong>Your first 3 steps:</strong></p>
        <ol>${steps}</ol>
        <p>Your printable 7-page Belly Type Report is ready — Old Rule vs New Rule, your type guide, a Full Plate, breakfasts, recipes, and a 5-day Daily 3 tracker.</p>
        ${cta(reportUrl, "Open my Belly Type Report")}
        <p>${BELLY_QUIZ_BRIDGE}</p>
        ${cta(publicUrl("/book"), "Book a Free 30-Min Reset Call")}
        <p style="text-align:center;"><a href="${publicUrl(bellyResetHref(profile.tag))}" style="color:${FOREST};font-weight:700;">Join the Free 5-Day Belly Reset</a></p>
      `
    ),
  };
}

export function getBellyQuizDay1Email(firstName: string, ctx: BellyQuizEmailContext = {}) {
  const profile = profileFor(ctx.bellyType);
  return {
    subject: "The #1 mistake women make with a midlife belly",
    html: wrap(
      firstName,
      "The #1 mistake",
      `
        <p>The most common mistake I see is treating a ${profile.shortName} like a younger body that just needs more discipline.</p>
        <p>When the belly is sending a ${profile.shortName.toLowerCase()} message, cutting harder or starting over Monday usually makes the signal louder. Your first 3 steps were chosen for that reason — small, specific, and kind to a 40+ body.</p>
        <p>Keep the step that felt easiest yesterday. That is how a reset starts.</p>
        ${cta(publicUrl("/belly-quiz"), "Revisit my quiz results")}
      `
    ),
  };
}

export function getBellyQuizDay3Email(firstName: string) {
  return {
    subject: "Why fixing one piece never sticks",
    html: wrap(
      firstName,
      "One piece is not the whole story",
      `
        <p>Hormones, stress, gut irritation, and food noise love to travel together. You can clean up breakfast and still feel wired. You can calm your evenings and still wake up bloated.</p>
        <p>${BELLY_QUIZ_BRIDGE}</p>
        <p>That is why a single-trick plan so often fades by week two. The women who keep their results work all four, with support, in real life.</p>
        ${cta(publicUrl("/reclaim"), "See the 6-week program")}
      `
    ),
  };
}

export function getBellyQuizDay5Email(firstName: string) {
  return {
    subject: "I didn't recognize my body anymore",
    html: wrap(
      firstName,
      "A story I know well",
      `
        <p>There was a season when I did not recognize my body anymore. I was doing the things that used to work, and my belly, sleep, and energy kept answering with a different story.</p>
        <p>What changed was not another round of trying harder. It was finally treating the belly as a messenger — hormones, stress, gut, and food noise — and getting support to work them together.</p>
        <p>If that sounds familiar, you are not behind. You are ready for a plan that matches this season of life. With or without GLP-1s.</p>
        ${cta(publicUrl("/about"), "Read more about Lee Anne")}
      `
    ),
  };
}

export function getBellyQuizDay7Email(firstName: string, ctx: BellyQuizEmailContext = {}) {
  const profile = profileFor(ctx.bellyType);
  return {
    subject: "Ready to work on all four together?",
    html: wrap(
      firstName,
      "Your next right step",
      `
        <p>You now know your belly type: <strong>${profile.name}</strong>. The free steps are a start. Lasting change after 40 usually needs a live small group that can hold hormones, stress, gut, and food noise at the same time.</p>
        <p>Lee Anne Chapman and Sara Graham coach the Mind and Body Reset 6-week program together. The easiest way in is a free 30-minute Reset Call — no pressure, just a clear next step.</p>
        ${cta(publicUrl("/book"), "Book a Free 30-Min Reset Call")}
        <p style="text-align:center;"><a href="${publicUrl("/reclaim")}" style="color:${FOREST};font-weight:700;">Learn about the 6-week RECLAIM program</a></p>
      `
    ),
  };
}

export const BELLY_QUIZ_DAY_OFFSETS = [0, 1, 3, 5, 7] as const;

export const BELLY_QUIZ_EMAILS = [
  getBellyQuizDay0Email,
  getBellyQuizDay1Email,
  getBellyQuizDay3Email,
  getBellyQuizDay5Email,
  getBellyQuizDay7Email,
];

export const BELLY_QUIZ_SEQUENCE_STEPS = [
  { day: 0, title: "Day 0 · Result + Report", subject: "Your Belly Type + printable report" },
  { day: 1, title: "Day 1 · #1 Mistake", subject: "The #1 mistake women make with a midlife belly" },
  { day: 3, title: "Day 3 · Why one piece never sticks", subject: "Why fixing one piece never sticks" },
  { day: 5, title: "Day 5 · Story", subject: "I didn't recognize my body anymore" },
  { day: 7, title: "Day 7 · Bridge to /book & 6-Week RECLAIM", subject: "Ready to work on all four together?" },
] as const;
