import { BRAND, SITE_URL } from "@shared/brand";
import {
  BELLY_RESET_COPY,
  BELLY_RESET_DAYS,
  BELLY_RESET_PATH,
  BELLY_TYPE_LABELS,
  formatBellyResetRange,
  type BellyType,
} from "@shared/bellyReset";
import { buildNewsletterHtml } from "./newsletterShell";

const PAGE = `${SITE_URL}${BELLY_RESET_PATH}`;
const BOOK = `${SITE_URL}/book`;
const RECLAIM = `${SITE_URL}/reclaim`;

export type BellyResetEmail = {
  step: number;
  subject: string;
  previewText: string;
  headline: string;
  html: string;
  text: string;
};

function p(text: string): string {
  return `<p>${text}</p>`;
}

function joinHtml(parts: string[]): string {
  return parts.join("\n");
}

const PERSONAL_LINES: Record<BellyType, readonly [string, string, string, string, string]> = {
  "belly-hormone": [
    "Hormone belly often shows up as a tighter waist even when the scale barely moves. Fiber helps your body clear what it no longer needs.",
    "Hormone shifts can make food noise louder in the afternoon. The pause is a skill, not a personality test.",
    "A full plate steadies the blood-sugar swing that hormone belly loves. Protein, fiber, and color — not a smaller plate.",
    "Hormone belly responds better to smarter minutes than to punishing cardio. Walk, then two strength moves.",
    "Short sleep makes hormone belly louder the next day. Phone down is a hormone tool.",
  ],
  "belly-cortisol": [
    "Cortisol belly is often a stress-and-storage story. One fiber add is a calmer first step than another restriction rule.",
    "If your belly type is Cortisol, the 'willpower' crash is usually a nervous-system crash. Pause first.",
    "Under-eating keeps cortisol high. The other half of the plate is how you feed a stressed body.",
    "Cortisol does not need a 5am bootcamp. Smarter minutes tell your body it is safe to let go.",
    "Cortisol and sleep travel together. Protect the last 30 minutes and tomorrow's belly gets quieter.",
  ],
  "belly-gut": [
    "If your belly type is Gut, this is your day. Go slow with fiber, add water, and let digestion catch up.",
    "Gut belly and food noise often ride together after a rushed meal. The 10-minute pause gives your gut a vote.",
    "A full plate with color is gut food. Eat the other half — the plants — instead of shrinking the meal.",
    "A walk after meals is one of the kindest things you can do for a sluggish gut. Smarter minutes, not more punishment.",
    "Your gut keeps a night shift. Sleep is when a lot of that repair happens.",
  ],
  "belly-foodnoise": [
    "Food-noise belly is rarely a protein shortage. A fiber gap leaves you hunting for the next bite.",
    "If your belly type is Food Noise, willpower was never the missing piece. The 10-minute pause is.",
    "Eating less usually makes food noise louder. Eating the other half — fiber and color — is what quiets it.",
    "More cardio can make food noise hungrier. Smarter minutes move you without opening the pantry.",
    "Tired brains get louder food noise. Sleep is a food-noise tool.",
  ],
  "belly-perfectstorm": [
    "Perfect Storm belly is more than one lever. Start with one fiber add, not five changes at once.",
    "When everything feels loud, willpower is a terrible plan. One 10-minute pause is enough for today.",
    "Perfect Storm plates fail when they get smaller. Build the other half and let fullness do its job.",
    "You do not have to fix steps, cardio, and strength this week. Thirty smarter minutes plus two moves.",
    "Perfect Storm bodies feel every short night. Sleep is the reset that makes the other four days stick.",
  ],
};

const GENERIC_LINES: readonly [string, string, string, string, string] = [
  "Most women in this season are not short on protein. They are short on fiber, and the jeans notice.",
  "If evenings feel like a willpower problem, look for food noise first. Pause, then decide.",
  "Eating less is the old plan. Eating the other half of the plate is the reset.",
  "You do not need 10,000 steps. You need smarter minutes you can repeat.",
  "Age gets the blame. Sleep is usually the quieter culprit.",
];

export function bellyTypePersonalLine(bellyType: BellyType | null | undefined, day: 1 | 2 | 3 | 4 | 5): string {
  const lines = bellyType ? PERSONAL_LINES[bellyType] : GENERIC_LINES;
  return lines[day - 1];
}

function disclaimerHtml(): string {
  return joinHtml([
    p(BELLY_RESET_COPY.fullness),
    p(BELLY_RESET_COPY.fiberCaution),
    p(`<em>${BELLY_RESET_COPY.medical}</em>`),
  ]);
}

function wrap(opts: {
  firstName: string;
  subject: string;
  previewText: string;
  headline: string;
  subheadline?: string;
  bodyHtml: string;
  ctaLabel: string;
  ctaUrl: string;
  text: string;
  step: number;
}): BellyResetEmail {
  const html = buildNewsletterHtml({
    firstName: opts.firstName,
    previewText: opts.previewText,
    headline: opts.headline,
    subheadline: opts.subheadline ?? null,
    bodyHtml: opts.bodyHtml,
    ctaLabel: opts.ctaLabel,
    ctaUrl: opts.ctaUrl,
    signOffName: "LeeAnne & Sara",
    signOffTitle: `Mind and Body Reset · ${BRAND.name}`,
  });
  return {
    step: opts.step,
    subject: opts.subject,
    previewText: opts.previewText,
    headline: opts.headline,
    html,
    text: opts.text,
  };
}

export function buildBellyResetEmail(opts: {
  step: number;
  firstName: string;
  bellyType?: BellyType | null;
  startDate: string;
}): BellyResetEmail {
  const name = opts.firstName.trim() || "friend";
  const range = formatBellyResetRange(opts.startDate);
  const typeLabel = opts.bellyType ? BELLY_TYPE_LABELS[opts.bellyType] : null;
  const typeNote = typeLabel ? ` Your Belly Type: ${typeLabel}.` : "";

  if (opts.step === 0) {
    const bodyHtml = joinHtml([
      p(`You're in. Welcome to the free <strong>5-Day Belly Reset</strong>. We start <strong>${range}</strong>.${typeNote}`),
      p("This is not another starve-and-restart plan. For five days we bust one myth a day and practice one small Daily 3: Fuel, Move, Reset."),
      p("<strong>Your 60-second scorecard</strong> — answer each from 1 (hard) to 5 (easy), then add them up. Keep the number. We'll rescore on Day 5."),
      `<ol>${[
        "How easy is it to zip or button your jeans?",
        "How steady is your afternoon energy?",
        "How quiet is the food noise in your head?",
        "How rested do you feel when you wake up?",
        "How calm does your belly feel after meals?",
      ]
        .map((item) => `<li>${item}</li>`)
        .join("")}</ol>`,
      p("Print or check off the Daily 3 tracker on the challenge page. Progress over perfect."),
      disclaimerHtml(),
    ]);
    return wrap({
      step: 0,
      firstName: name,
      subject: "You're in: your 60-second Belly Reset scorecard",
      previewText: "Score it once now. We'll look again on Day 5.",
      headline: "You're in.",
      subheadline: `5-Day Belly Reset · ${range}`,
      bodyHtml,
      ctaLabel: "Open my tracker",
      ctaUrl: PAGE,
      text: `Hi ${name},\n\nYou're in the 5-Day Belly Reset. We start ${range}.${typeNote}\n\nTake the 60-second scorecard on ${PAGE}.\n\n${BELLY_RESET_COPY.medical}\n`,
    });
  }

  const day = BELLY_RESET_DAYS[opts.step - 1];
  if (!day) {
    throw new Error(`Unknown Belly Reset email step ${opts.step}`);
  }
  const personal = bellyTypePersonalLine(opts.bellyType, day.n as 1 | 2 | 3 | 4 | 5);

  if (opts.step < 5) {
    const bodyHtml = joinHtml([
      p(`Day ${day.n} myth: <em>"${day.myth}."</em>`),
      p(`<strong>${day.truth}</strong>`),
      p(personal),
      p(`Today's practice: <strong>${day.practice}</strong>.`),
      p(`Daily 3 — Fuel: ${day.fuel} Move: ${day.move} Reset: ${day.reset}`),
      disclaimerHtml(),
    ]);
    return wrap({
      step: opts.step,
      firstName: name,
      subject: `Day ${day.n}: ${day.truth}`,
      previewText: day.practice,
      headline: `Day ${day.n}`,
      subheadline: day.truth,
      bodyHtml,
      ctaLabel: "Check off today's Daily 3",
      ctaUrl: PAGE,
      text: `Hi ${name},\n\nDay ${day.n}: ${day.truth}\n${personal}\nPractice: ${day.practice}\n\n${PAGE}\n`,
    });
  }

  const bodyHtml = joinHtml([
    p(`Day 5 myth: <em>"${day.myth}."</em>`),
    p(`<strong>${day.truth}</strong>`),
    p(personal),
    p(`Today's practice: <strong>${day.practice}</strong>. Then rescore the same 60-second card from Day 0.`),
    p("<strong>Doors are open.</strong> If these five days showed you the pattern, the next step is a conversation — not another Monday restart."),
    p(
      `Book a free 30-minute Reset Call: <a href="${BOOK}">mindandbodyresetcoach.com/book</a>.`
    ),
    p(
      `Or look at 6-Week RECLAIM: <a href="${RECLAIM}">mindandbodyresetcoach.com/reclaim</a>.`
    ),
    disclaimerHtml(),
  ]);
  return wrap({
    step: 5,
    firstName: name,
    subject: "Day 5: doors are open",
    previewText: "Rescore, then book a free Reset Call or look at 6-Week RECLAIM.",
    headline: "Day 5 — doors are open",
    subheadline: day.truth,
    bodyHtml,
    ctaLabel: "Book my free Reset Call",
    ctaUrl: BOOK,
    text: `Hi ${name},\n\nDay 5: ${day.truth}\n${personal}\n\nDoors are open.\nBook: ${BOOK}\n6-Week RECLAIM: ${RECLAIM}\n`,
  });
}

export function listBellyResetEmailDrafts(startDate: string, bellyType?: BellyType | null) {
  return [0, 1, 2, 3, 4, 5].map((step) => {
    const email = buildBellyResetEmail({
      step,
      firstName: "Friend",
      bellyType: bellyType ?? null,
      startDate,
    });
    return {
      step,
      subject: email.subject,
      previewText: email.previewText,
      headline: email.headline,
    };
  });
}

export const BELLY_RESET_REASON_LINE =
  "You're receiving this because you joined the free 5-Day Belly Reset at mindandbodyresetcoach.com.";
