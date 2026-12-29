import { SITE_URL } from "./brand";
import { BELLY_RESET_PRICE_USD, KICKSTART_NAME, RECLAIM_KICKSTART_PRICE, RECLAIM_LIST_PRICE } from "./programPricing";

export const BELLY_RESET_PATH = "/belly-reset";
export const BELLY_RESET_CLAIM_KEY = "mbr_belly_reset_claim";
export const BELLY_RESET_SEGMENT = "leadgen_belly_reset";
export const BELLY_RESET_PAID_SEGMENT = "belly_reset_paid";
export const BELLY_RESET_FIVE_FOR_FIVE_TAG = "belly-reset-5-for-5";
export const BELLY_RESET_DEFAULT_START = "2027-01-18";
export const BELLY_RESET_OLD_DEFAULT_START = "2027-01-04";
export const BELLY_RESET_DAY_COUNT = 5;
export const BELLY_RESET_EMAIL_STEPS = 7; // Day 0 + Days 1–5 + post-challenge
export const RAMP_DEFAULT_START = "2027-01-04";
export const RAMP_DEFAULT_END = "2027-01-17";
export const RAMP_DAY_COUNT = 14;
export const REFERRAL_REWARD_AT = 5;
export const BELLY_RESET_PRODUCT = "belly_reset";

export const BELLY_TYPES = [
  "belly-hormone",
  "belly-cortisol",
  "belly-gut",
  "belly-foodnoise",
  "belly-perfectstorm",
] as const;

export type BellyType = (typeof BELLY_TYPES)[number];

export const BELLY_TYPE_LABELS: Record<BellyType, string> = {
  "belly-hormone": "Hormone",
  "belly-cortisol": "Cortisol",
  "belly-gut": "Gut",
  "belly-foodnoise": "Food Noise",
  "belly-perfectstorm": "Perfect Storm",
};

export type Daily3Key = "fuel" | "move" | "reset";

export type Daily3Day = {
  fuel: boolean;
  move: boolean;
  reset: boolean;
};

export type ScorecardKey = "energy" | "sleep" | "cravings" | "bloating" | "mood";

export type Scorecard = Record<ScorecardKey, number>;

export type BellyResetCheckins = {
  days: Daily3Day[];
  scoreDay0: Scorecard | null;
  scoreDay1: Scorecard | null;
  scoreDay5: Scorecard | null;
};

export const BELLY_RESET_DAYS = [
  {
    n: 1,
    myth: "I just need more protein",
    truth: "It's not protein. It's your fiber gap.",
    practice: "Fiber Gap Test",
    fuel: "Take the Fiber Gap Test. Add one fiber food you already like.",
    move: "A 10-minute walk after one meal.",
    reset: "Drink a glass of water with that fiber add.",
  },
  {
    n: 2,
    myth: "I have no willpower",
    truth: "It's not willpower. It's food noise.",
    practice: "10-Minute Pause",
    fuel: "Eat a real meal before the noisy hour hits.",
    move: "Stand up and change rooms when the noise starts.",
    reset: "Do the 10-Minute Pause before you decide.",
  },
  {
    n: 3,
    myth: "I need to eat less",
    truth: "It's not eating less. It's eating the other half.",
    practice: "Full Plate: protein + fiber + color",
    fuel: "Build one Full Plate: protein + fiber + color.",
    move: "Walk to the kitchen and plate it. No grazing from the pan.",
    reset: "Stop at satisfied, not stuffed. Notice the other half.",
  },
  {
    n: 4,
    myth: "I need 10,000 steps and more cardio",
    truth: "It's not more steps. It's smarter minutes.",
    practice: "30-min Japanese walk + 2 strength moves",
    fuel: "Keep one Full Plate. Don't earn the walk.",
    move: "30-minute Japanese walk + 2 strength moves.",
    reset: "Stop while you still feel good. Smarter minutes, not more punishment.",
  },
  {
    n: 5,
    myth: "It's just my age",
    truth: "It's not your age. It's your sleep.",
    practice: "Phone down 30 min before bed + rescore",
    fuel: "Eat dinner with a little runway before bed.",
    move: "A gentle evening walk or stretch. Then dim the lights.",
    reset: "Phone down 30 minutes before bed. Rescore your Day 0/1 card.",
  },
] as const;

export const SCORECARD_KEYS: ScorecardKey[] = ["energy", "sleep", "cravings", "bloating", "mood"];

export const SCORECARD_PROMPTS: { key: ScorecardKey; label: string }[] = [
  { key: "energy", label: "Energy" },
  { key: "sleep", label: "Sleep" },
  { key: "cravings", label: "Cravings" },
  { key: "bloating", label: "Bloating" },
  { key: "mood", label: "Mood" },
];

export const DEFAULT_RAMP_GOALS: { dayIndex: number; subject: string; body: string; weekChallenge: string }[] =
  Array.from({ length: RAMP_DAY_COUNT }, (_, i) => {
    const dayIndex = i + 1;
    const week1 = dayIndex <= 7;
    return {
      dayIndex,
      subject: `[PLACEHOLDER] Ramp-up Day ${dayIndex}: ${week1 ? "Water week" : "Easy movement week"}`,
      body: `[PLACEHOLDER — Lee Anne and Sara are still finalizing this.] Today's small goal: ${
        week1 ? "drink your water." : "take a 10-minute walk."
      }`,
      weekChallenge: week1
        ? "[PLACEHOLDER] Week 1 micro-challenge: Water week — drink a glass of water with each meal."
        : "[PLACEHOLDER] Week 2 micro-challenge: Easy movement week — a 10-minute walk most days.",
    };
  });

export function isBellyType(value: string | null | undefined): value is BellyType {
  return !!value && (BELLY_TYPES as readonly string[]).includes(value);
}

/** Accept quiz tags from ?belly_type= and ignore anything else. */
export function parseBellyType(raw: string | null | undefined): BellyType | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase().replace(/_/g, "-");
  if (isBellyType(normalized)) return normalized;
  const aliases: Record<string, BellyType> = {
    hormone: "belly-hormone",
    cortisol: "belly-cortisol",
    gut: "belly-gut",
    foodnoise: "belly-foodnoise",
    "food-noise": "belly-foodnoise",
    perfectstorm: "belly-perfectstorm",
    "perfect-storm": "belly-perfectstorm",
  };
  return aliases[normalized] ?? null;
}

export function emptyScorecard(): Scorecard {
  return { energy: 5, sleep: 5, cravings: 5, bloating: 5, mood: 5 };
}

export function parseScorecard(raw: unknown): Scorecard | null {
  if (!raw) return null;
  let value: unknown = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!value || typeof value !== "object") return null;
  const obj = value as Partial<Scorecard>;
  const next = emptyScorecard();
  for (const key of SCORECARD_KEYS) {
    const n = Number(obj[key]);
    if (!Number.isFinite(n)) return null;
    next[key] = Math.min(10, Math.max(1, Math.round(n)));
  }
  return next;
}

export function scorecardTotal(card: Scorecard | null | undefined): number | null {
  if (!card) return null;
  return SCORECARD_KEYS.reduce((sum, key) => sum + card[key], 0);
}

export function emptyCheckins(): BellyResetCheckins {
  return {
    days: Array.from({ length: BELLY_RESET_DAY_COUNT }, () => ({
      fuel: false,
      move: false,
      reset: false,
    })),
    scoreDay0: null,
    scoreDay1: null,
    scoreDay5: null,
  };
}

export function parseCheckins(raw: unknown): BellyResetCheckins {
  const empty = emptyCheckins();
  if (!raw) return empty;
  let value: unknown = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return empty;
    }
  }
  if (!value || typeof value !== "object") return empty;
  const obj = value as Partial<BellyResetCheckins> & { scoreDay1?: unknown; scoreDay5?: unknown };
  const days = Array.isArray(obj.days) ? obj.days : [];
  return {
    days: empty.days.map((fallback, i) => {
      const row = days[i];
      if (!row || typeof row !== "object") return fallback;
      return {
        fuel: !!(row as Daily3Day).fuel,
        move: !!(row as Daily3Day).move,
        reset: !!(row as Daily3Day).reset,
      };
    }),
    scoreDay0: parseScorecard(obj.scoreDay0),
    scoreDay1: parseScorecard(obj.scoreDay1),
    scoreDay5: parseScorecard(obj.scoreDay5),
  };
}

export function dayIsComplete(day: Daily3Day | undefined): boolean {
  return !!day && day.fuel && day.move && day.reset;
}

export function completedDayCount(checkins: BellyResetCheckins): number {
  return checkins.days.filter(dayIsComplete).length;
}

export function isFiveForFive(checkins: BellyResetCheckins): boolean {
  return completedDayCount(checkins) === BELLY_RESET_DAY_COUNT;
}

export function parseTags(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.filter((t): t is string => typeof t === "string" && t.trim().length > 0);
  }
  if (typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    return parseTags(parsed);
  } catch {
    return [];
  }
}

export function uniqueTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const tag of tags) {
    const clean = tag.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

export function tagsForSignup(opts: {
  bellyType?: BellyType | null;
  existing?: string[];
  fiveForFive?: boolean;
  paid?: boolean;
}): string[] {
  const tags = [...(opts.existing ?? []), BELLY_RESET_SEGMENT];
  if (opts.paid) tags.push(BELLY_RESET_PAID_SEGMENT);
  if (opts.bellyType) tags.push(opts.bellyType);
  if (opts.fiveForFive) tags.push(BELLY_RESET_FIVE_FOR_FIVE_TAG);
  return uniqueTags(tags);
}

export function addDaysYmd(startYmd: string, days: number): string {
  const [year, month, day] = startYmd.split("-").map(Number);
  const utc = Date.UTC(year, month - 1, day + days);
  const d = new Date(utc);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

export function bellyResetEndDate(startYmd: string): string {
  return addDaysYmd(startYmd, BELLY_RESET_DAY_COUNT - 1);
}

export function isYmd(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function formatLongDate(ymd: string): string {
  const [year, month, day] = ymd.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatBellyResetRange(startYmd: string): string {
  return `${formatLongDate(startYmd)}–${formatLongDate(bellyResetEndDate(startYmd))}`;
}

export function formatRampRange(startYmd: string, endYmd: string): string {
  return `${formatLongDate(startYmd)}–${formatLongDate(endYmd)}`;
}

/**
 * Step 0 is the welcome (sent after paid enrollment).
 * Steps 1–5 send on startDate + (step-1).
 * Step 6 is the post-challenge Kickstart offer the day after Day 5.
 */
export function dueBellyResetSteps(opts: {
  today: string;
  startDate: string;
  signupDate: string;
  sentSteps: Iterable<number>;
}): number[] {
  const sent = new Set(opts.sentSteps);
  const due: number[] = [];
  for (let step = 1; step <= BELLY_RESET_DAY_COUNT; step++) {
    if (sent.has(step)) continue;
    const sendDate = addDaysYmd(opts.startDate, step - 1);
    if (opts.today >= sendDate && opts.signupDate <= sendDate) {
      due.push(step);
    }
  }
  const postDate = addDaysYmd(bellyResetEndDate(opts.startDate), 1);
  if (!sent.has(6) && opts.today >= postDate && opts.signupDate <= postDate) {
    due.push(6);
  }
  return due;
}

export function rampDayIndex(today: string, rampStart: string): number | null {
  if (today < rampStart) return null;
  const start = Date.UTC(
    Number(rampStart.slice(0, 4)),
    Number(rampStart.slice(5, 7)) - 1,
    Number(rampStart.slice(8, 10))
  );
  const now = Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, Number(today.slice(8, 10)));
  const idx = Math.round((now - start) / 86400000) + 1;
  if (idx < 1 || idx > RAMP_DAY_COUNT) return null;
  return idx;
}

/** Paid challenge participants start a personal 14-day ramp on the day they pay. */
export function personalRampDayIndex(today: string, startedOn: string): number | null {
  return rampDayIndex(today, startedOn);
}

export type KickstartLinkRecord = {
  email: string;
  paidAt: Date | string | null;
  kickstartToken: string | null;
  kickstartUsedAt: Date | string | null;
};

export function evaluateKickstartLink(opts: {
  token: string | null | undefined;
  email: string | null | undefined;
  record: KickstartLinkRecord | null;
}): { ok: true } | { ok: false; reason: "missing" | "wrong-person" | "used" | "unpaid" } {
  const token = opts.token?.trim() ?? "";
  const email = opts.email?.trim().toLowerCase() ?? "";
  if (!token || !email || !opts.record) return { ok: false, reason: "missing" };
  if (!opts.record.paidAt) return { ok: false, reason: "unpaid" };
  if ((opts.record.kickstartToken ?? "") !== token) return { ok: false, reason: "missing" };
  if (opts.record.email.trim().toLowerCase() !== email) return { ok: false, reason: "wrong-person" };
  if (opts.record.kickstartUsedAt) return { ok: false, reason: "used" };
  return { ok: true };
}

export function kickstartEnrollUrl(token: string): string {
  return `${SITE_URL}/enroll?kickstart=${encodeURIComponent(token)}`;
}

export function referralRewardEarned(paidReferralCount: number): boolean {
  return paidReferralCount >= REFERRAL_REWARD_AT;
}

export function checkoutPaymentConfirmed(session: {
  payment_status?: string | null;
  status?: string | null;
  metadata?: { product?: string | null } | null;
}): boolean {
  return session.metadata?.product === BELLY_RESET_PRODUCT && session.payment_status === "paid";
}

export function bellyResetPageUrl(opts?: { bellyType?: BellyType | null; ref?: string | null }): string {
  const params = new URLSearchParams();
  if (opts?.bellyType) params.set("belly_type", opts.bellyType);
  if (opts?.ref) params.set("ref", opts.ref);
  const q = params.toString();
  return `${SITE_URL}${BELLY_RESET_PATH}${q ? `?${q}` : ""}`;
}

export const BELLY_RESET_COPY = {
  headline: `The 5-Day Belly Reset. (It's not what you think.)`,
  subhead: `A 5-day reset for women 45-65 who are doing "everything right" and still can't zip their jeans. No starving, no 5am bootcamps, no starting over Monday.`,
  cta: `Join the 5-Day Challenge — $${BELLY_RESET_PRICE_USD}`,
  hosts:
    "Hosted by LeeAnne Chapman and Sara Graham, Mind and Body Reset. No shame, no restriction, no starting over on Monday.",
  fullness:
    "These five days are built to help you boost your body's own fullness hormone — with fiber, a full plate, and steadier meals — not a shortcut shot.",
  fiberCaution:
    "Raise fiber slowly and drink water as you go. A sudden jump can leave you bloated and discouraged.",
  medical:
    "This challenge is for education, not medical advice. Talk with your doctor before making big changes.",
  giveaway: "Participate and post to get entered in the live-event and daily prize drawings.",
  kickstart: `${KICKSTART_NAME}: paid challenge participants get 6-week RECLAIM for $${RECLAIM_KICKSTART_PRICE} (list $${RECLAIM_LIST_PRICE.toLocaleString("en-US")}).`,
} as const;
