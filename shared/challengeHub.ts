import { BELLY_RESET_DAYS, SCORECARD_KEYS, type Daily3Day, type Daily3Key, type Scorecard } from "./bellyReset";
import { SITE_URL } from "./brand";

export const CHALLENGE_HUB_PATH = "/habit-tracker?focus=belly-reset";
export const PROGRAM_HUB_PATH = "/habit-tracker?focus=six-habits";
export const BELLY_RESET_CHECKOUT_PATH = "/belly-reset";
export const BOOK_CALL_PATH = "/book";

export type ChallengeGroupKind = "ramp" | "challenge" | "fast" | "custom";

export type DayContent = {
  dayNumber: number;
  myth: string;
  truth: string;
  practice: string;
  fuel: string;
  move: string;
  reset: string;
  videoUrl: string;
  action: string;
  liveTime: string;
  liveUrl: string;
};

export const DEFAULT_DAY_CONTENT: DayContent[] = BELLY_RESET_DAYS.map((day) => ({
  dayNumber: day.n,
  myth: day.myth,
  truth: day.truth,
  practice: day.practice,
  fuel: day.fuel,
  move: day.move,
  reset: day.reset,
  videoUrl: "",
  action: day.practice,
  liveTime: "Today’s live time will be posted here.",
  liveUrl: "",
}));

const MEMBER_FALLBACKS: Record<string, string> = {
  video: "Today’s video is coming soon.",
  live: "Today’s live time will be posted here.",
  action: "Today’s gentle step is on its way.",
  ramp: "This week we’re keeping it simple, one small promise at a time.",
};

/** Member screens never show internal notes. Admin editors still see the stored text. */
export function memberCopy(text: string | null | undefined, fallback: string): string {
  const clean = (text ?? "").trim();
  if (!clean) return fallback;
  if (/placeholder|finalize|todo|admin|editable|stripe|enrollment/i.test(clean)) return fallback;
  return clean;
}

export function memberFallbacks() {
  return MEMBER_FALLBACKS;
}

/** Day 1 unlocks Fuel, Day 2 adds Move, Day 3 onward unlocks Reset. Friday uses all three. */
export function daily3Unlocked(dayNumber: number): Record<Daily3Key, boolean> {
  const day = Math.max(0, Math.floor(dayNumber));
  return {
    fuel: day >= 1,
    move: day >= 2,
    reset: day >= 3,
  };
}

export function applyDaily3Toggle(opts: {
  dayNumber: number;
  current: Daily3Day;
  key: Daily3Key;
  value: boolean;
}): Daily3Day {
  const unlocked = daily3Unlocked(opts.dayNumber);
  if (!unlocked[opts.key]) {
    throw new Error("We’ll open that Daily 3 box when its day arrives.");
  }
  return { ...opts.current, [opts.key]: opts.value };
}

export function scorecardBeforeAfter(before: Scorecard | null, after: Scorecard | null) {
  if (!before && !after) return null;
  const rows = SCORECARD_KEYS.map((key) => {
    const start = before?.[key] ?? null;
    const end = after?.[key] ?? null;
    return {
      key,
      before: start,
      after: end,
      delta: start != null && end != null ? end - start : null,
    };
  });
  return { rows, before, after };
}

export function displayMemberName(fullName: string | null | undefined, firstName?: string | null): string {
  const source = (fullName ?? firstName ?? "").trim();
  if (!source) return "Member";
  const parts = source.split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "Member";
  if (parts.length === 1) return first;
  const last = parts[parts.length - 1] ?? "";
  const initial = last.charAt(0).toUpperCase();
  return initial ? `${first} ${initial}.` : first;
}

const BLOCKED = [
  "fuck",
  "shit",
  "bitch",
  "asshole",
  "cunt",
  "nigger",
  "faggot",
  "kill yourself",
  "kys",
];

export function containsAbuse(text: string): boolean {
  const normalized = text.toLowerCase().replace(/[^a-z0-9\s]/g, " ");
  return BLOCKED.some((word) => normalized.includes(word));
}

export function assertCleanText(text: string, label = "Post"): string {
  const clean = text.trim();
  if (!clean) throw new Error(`${label} cannot be empty.`);
  if (clean.length > 2000) throw new Error(`${label} is too long.`);
  if (containsAbuse(clean)) throw new Error("Let’s keep this a kind place. Try saying that another way.");
  return clean;
}

export function canSeeGroupFeed(opts: { isAdmin: boolean; isMember: boolean }): boolean {
  return opts.isAdmin || opts.isMember;
}

export function canPostToGroup(opts: { isAdmin: boolean; isMember: boolean }): boolean {
  return opts.isAdmin || opts.isMember;
}

export function canSeePost(opts: {
  isAdmin: boolean;
  isMember: boolean;
  hidden: boolean;
  deleted: boolean;
}): boolean {
  if (opts.deleted) return opts.isAdmin;
  if (!canSeeGroupFeed(opts)) return false;
  if (opts.hidden) return opts.isAdmin;
  return true;
}

export function giveawayAlreadyEntered(existingEmails: Iterable<string>, email: string): boolean {
  const needle = email.trim().toLowerCase();
  for (const item of existingEmails) {
    if (item.trim().toLowerCase() === needle) return true;
  }
  return false;
}

export type PushSettings = {
  dailyReminderEnabled: boolean;
  dailyReminderTime: string;
  liveEventEnabled: boolean;
  coachPostEnabled: boolean;
  scheduledPushEnabled: boolean;
};

export const DEFAULT_PUSH_SETTINGS: PushSettings = {
  dailyReminderEnabled: false,
  dailyReminderTime: "08:00",
  liveEventEnabled: false,
  coachPostEnabled: false,
  scheduledPushEnabled: false,
};

/** Deploy and boot never send. Admin must turn a channel on, and the member must allow challenge pushes. */
export function pushShouldSend(opts: {
  channelEnabled: boolean;
  memberChallengePushEnabled: boolean;
  due: boolean;
  alreadySent: boolean;
  deployBoot?: boolean;
}): boolean {
  if (opts.deployBoot) return false;
  if (!opts.channelEnabled) return false;
  if (!opts.memberChallengePushEnabled) return false;
  if (!opts.due) return false;
  if (opts.alreadySent) return false;
  return true;
}

export function referralLink(code: string | null | undefined): string | null {
  if (!code) return null;
  return `${SITE_URL}${BELLY_RESET_CHECKOUT_PATH}?ref=${encodeURIComponent(code)}`;
}

export function checkoutLink(): string {
  return `${SITE_URL}${BELLY_RESET_CHECKOUT_PATH}`;
}

export function kickstartLink(token: string | null | undefined): string | null {
  if (!token) return null;
  return `${SITE_URL}/enroll?kickstart=${encodeURIComponent(token)}`;
}

export function facebookGroupVisible(url: string | null | undefined): string | null {
  const clean = url?.trim() ?? "";
  return clean ? clean : null;
}

export const PROGRAM_DISPLAY_NAME = "6 Habits in 6 Weeks";
export const CHALLENGE_JOIN_BUTTON = "Join the 5-Day Belly Reset, $9.99";
export const PROGRAM_JOIN_BUTTON = "Join 6 Habits in 6 Weeks";
export const PROGRAM_CARD_COPY = "Six weeks of one-on-one coaching to build the habits you want to keep.";
export const BELLY_CARD_BUTTON = "Join the challenge";
export const PROGRAM_CARD_BUTTON = "Learn more";
export const BOOK_CALL_LABEL = "Book a free call";
export const JOIN_CARD_BELLY = "belly-reset";
export const JOIN_CARD_PROGRAM = "six-habits";
export const JOIN_OFFER_BELLY = "belly-reset";
export const JOIN_OFFER_PROGRAM = "six-habits";
export const JOIN_OFFER_MEMBER = "member";

export type JoinOffer = typeof JOIN_OFFER_BELLY | typeof JOIN_OFFER_PROGRAM | typeof JOIN_OFFER_MEMBER;

/** Compact home cards each open only their own offer. */
export function joinOfferFromCard(card: typeof JOIN_CARD_BELLY | typeof JOIN_CARD_PROGRAM): JoinOffer {
  return card === JOIN_CARD_PROGRAM ? JOIN_OFFER_PROGRAM : JOIN_OFFER_BELLY;
}

export function joinOfferFromFocus(focus: string | null | undefined): JoinOffer | null {
  if (focus === "belly-reset") return JOIN_OFFER_BELLY;
  if (focus === "six-habits") return JOIN_OFFER_PROGRAM;
  return null;
}

export function joinViewShowsBelly(offer: JoinOffer, paid: boolean): boolean {
  if (offer === JOIN_OFFER_PROGRAM) return false;
  if (paid) return false;
  return true;
}

export function joinViewShowsProgram(offer: JoinOffer, paid: boolean): boolean {
  if (offer === JOIN_OFFER_PROGRAM) return true;
  if (offer === JOIN_OFFER_MEMBER) return paid;
  return false;
}

export function joinViewShowsMemberHub(offer: JoinOffer, paid: boolean): boolean {
  return paid && offer !== JOIN_OFFER_PROGRAM;
}

export function bookingCallHref(path: string | null | undefined = BOOK_CALL_PATH): string | null {
  const clean = path?.trim() ?? "";
  return clean ? clean : null;
}

export function joinCardStorageKey(userKey: string, card: string): string {
  return `mbr.join-card.${userKey}.${card}`;
}

/** Hidden while the dismissed challenge start date is still the current one. A new start date shows it once more. */
export function bellyResetJoinCardHidden(dismissedStartDate: string | null | undefined, currentStartDate: string): boolean {
  return !!dismissedStartDate && dismissedStartDate === currentStartDate;
}

export function programJoinCardHidden(dismissed: boolean): boolean {
  return dismissed;
}

export function hubScreen(paid: boolean): "join" | "member" {
  return paid ? "member" : "join";
}

export function joinMyths(days: { dayNumber: number; myth: string }[]) {
  return days.map((day) => ({ dayNumber: day.dayNumber, myth: day.myth }));
}

export function programOffer(opts: {
  kickstartValid: boolean;
  listPrice: number;
  kickstartPrice: number;
  deadlineLabel: string | null;
}) {
  const listPriceLabel = `$${opts.listPrice.toLocaleString("en-US")}`;
  if (opts.kickstartValid) {
    return {
      kind: "kickstart" as const,
      price: opts.kickstartPrice,
      priceLabel: `$${opts.kickstartPrice}`,
      listPriceLabel,
      deadlineLabel: opts.deadlineLabel,
      challengePriceCopy: "Challenge price, ends Jan 29",
      gentleDeadline: opts.deadlineLabel
        ? `This challenge price stays open through ${opts.deadlineLabel}.`
        : "This challenge price stays open through Friday, January 29 at 11:59 PM Mountain.",
    };
  }
  return {
    kind: "list" as const,
    price: opts.listPrice,
    priceLabel: listPriceLabel,
    listPriceLabel,
    deadlineLabel: null,
    challengePriceCopy: null,
    gentleDeadline: null,
  };
}

export function challengeCheckoutFields(opts: {
  email: string;
  firstName: string;
  userId: number;
}) {
  const email = opts.email.trim().toLowerCase();
  return {
    customer_email: email,
    metadata: {
      product: "belly_reset",
      customer_email: email,
      customer_name: opts.firstName.trim() || "Friend",
      user_id: String(opts.userId),
      app_account: "1",
    },
  };
}

export function statusRefreshUnlocks(wasPaid: boolean, nowPaid: boolean): boolean {
  return !wasPaid && nowPaid;
}

export function formatKickstartDeadlineLabel(deadlineLocal: string): string {
  const [datePart, timePart] = deadlineLocal.split("T");
  if (!datePart || !timePart) return "Friday, January 29 at 11:59 PM Mountain";
  const [year, month, day] = datePart.split("-").map(Number);
  const [hourRaw, minute] = timePart.split(":").map(Number);
  const hour = hourRaw ?? 23;
  const suffix = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 || 12;
  const date = new Date(Date.UTC(year, (month ?? 1) - 1, day ?? 1));
  const weekday = date.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
  const monthName = date.toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });
  return `${weekday}, ${monthName} ${day} at ${hour12}:${String(minute ?? 0).padStart(2, "0")} ${suffix} Mountain`;
}
