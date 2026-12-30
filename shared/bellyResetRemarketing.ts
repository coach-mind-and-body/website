import { SITE_URL } from "./brand";
import { bellyResetPageUrl, kickstartEnrollUrl } from "./bellyReset";

export const KICKSTART_DEFAULT_DEADLINE = "2027-01-29T23:59";
export const REMARKETING_STEP_COUNT = 5;
export const REMARKETING_EMAIL_KEYS = [
  "remarketing-1",
  "remarketing-2",
  "remarketing-3",
  "remarketing-4",
  "remarketing-5",
] as const;

export type RemarketingEmailKey = (typeof REMARKETING_EMAIL_KEYS)[number];
export type RemarketingWindow = "morning" | "evening";
export type RemarketingCtaKind = "belly-reset" | "kickstart" | "book";

export type RemarketingEmailDefault = {
  emailKey: RemarketingEmailKey;
  step: number;
  sendDate: string;
  sendWindow: RemarketingWindow;
  sendLabel: string;
  subject: string;
  preview: string;
  body: string;
  ctaLabel: string;
  ctaKind: RemarketingCtaKind;
  secondaryCtaLabel: string | null;
  secondaryCtaKind: RemarketingCtaKind | null;
  imageFile: string;
  imageAlt: string;
  imageWidth: number;
  imageHeight: number;
};

export const REMARKETING_EMAIL_DEFAULTS: RemarketingEmailDefault[] = [
  {
    emailKey: "remarketing-1",
    step: 0,
    sendDate: "2027-01-02",
    sendWindow: "morning",
    sendLabel: "Sat, Jan 2, 2027 · morning",
    subject: "You did the 12 Days. Here is what comes next",
    preview: "Two ways to keep your momentum going in January, including a private thank-you offer.",
    body: `Hi {first_name},

First, thank you for spending December with us in the 12 Days of Christmas challenge. Showing up for yourself during the busiest month of the year is no small thing.

You already started building momentum. Now we want to make sure January does not turn into another round of cutting calories, white-knuckling cravings, and promising yourself you will start over on Monday.

Because you joined us for the 12 Days, you have two ways to take your next step with us this month:

**Option 1: Join the 5-Day Belly Reset ($9.99, Jan 18 to 22)**
It is a live, 5-day challenge called "It's not what you think." Every day for 10 minutes, we bust one myth women 45 to 65 get told about midlife belly fat, 3pm crashes, bloating, cravings, and poor sleep. No starving, no 5am bootcamps, and no waist-measuring guilt. Plus, our free 2-week warm-up starts Monday, Jan 4 (Week 1 is simple water habits, Week 2 is easy movement), so you can ease right in.

**Option 2: Go straight into our 6 Habits in 6 Weeks coaching program at 50% off**
Our 6 Habits in 6 Weeks program is normally $1,200. As a thank-you for doing the 12 Days with us, you have your own private New Year's Kickstart link for **$597**. You do not need to do the 5-day challenge first if you already know you want real coaching and accountability this winter. This $597 rate is not offered anywhere else, and your private link closes **Friday, Jan 29 at 11:59 PM MT**.

Pick whichever step fits your January best. Either way, we would love to keep going with you.

Warmly,
Lee Anne Chapman & Sara Graham
Mind and Body Reset`,
    ctaLabel: "Join the 5-Day Belly Reset ($9.99)",
    ctaKind: "belly-reset",
    secondaryCtaLabel: "Or claim your private $597 6 Habits in 6 Weeks spot",
    secondaryCtaKind: "kickstart",
    imageFile: "lee-anne-sara.jpg",
    imageAlt: "Lee Anne Chapman and Sara Graham of Mind and Body Reset",
    imageWidth: 1200,
    imageHeight: 1097,
  },
  {
    emailKey: "remarketing-2",
    step: 1,
    sendDate: "2027-01-08",
    sendWindow: "morning",
    sendLabel: "Fri, Jan 8, 2027 · morning",
    subject: "The 5 midlife belly myths we are busting on Jan 18",
    preview: "If you are doing \"everything right\" and still feel stuck, this week is for you.",
    body: `Hi {first_name},

Our free 2-week warm-up is already rolling, and women in the app are posting their daily water wins. Next week we add easy movement. Then on **Monday, Jan 18**, we kick off the **5-Day Belly Reset ($9.99)**.

If you have been eating better than you did at 30, getting your steps in, and still wondering why your jeans feel tight and your brain will not stop thinking about snacks at 3pm, you are not broken. Your body changed the rules, and nobody sent you the new rulebook.

Here is what we are covering in 10 minutes a day, Jan 18 to 22:
- Day 1: Why more protein is only half the answer
- Day 2: Why cravings have nothing to do with willpower
- Day 3: Why eating less backfires after 45
- Day 4: Why 30 smarter minutes beat 10,000 steps
- Day 5: Why it was never "just your age"

We also host daily live check-ins with prize drawings for everyone who participates and posts in the Mind and Body Reset app.

And a quick reminder: because you were part of the 12 Days of Christmas, your private **$597 New Year's Kickstart link** for our 6 Habits in 6 Weeks coaching program (normally $1,200) is open right now. You do not have to wait for the 5-day challenge if you are ready for 6 weeks of real support. That link stays open through **Friday, Jan 29 at 11:59 PM MT**, and it is not offered anywhere else.

We hope to see you inside.

Lee Anne & Sara`,
    ctaLabel: "Save My Spot in the 5-Day Reset ($9.99)",
    ctaKind: "belly-reset",
    secondaryCtaLabel: "Or skip ahead to 6 Habits in 6 Weeks for $597",
    secondaryCtaKind: "kickstart",
    imageFile: "water-week.jpg",
    imageAlt: "A glass of water with lemon in a sunlit kitchen",
    imageWidth: 1200,
    imageHeight: 675,
  },
  {
    emailKey: "remarketing-3",
    step: 2,
    sendDate: "2027-01-14",
    sendWindow: "morning",
    sendLabel: "Thu, Jan 14, 2027 · morning",
    subject: "We start Monday (and your private link is still open)",
    preview: "Last few days to grab your $9.99 seat before the 5-Day Belly Reset begins.",
    body: `Hi {first_name},

The 5-Day Belly Reset starts **Monday, Jan 18**, and this is your friendly nudge to grab your $9.99 seat before we kick off.

When you join today, you get immediate access to the Mind and Body Reset app, our warm-up habits so you hit Monday running, daily 10-minute videos, daily live check-ins with prize drawings, and a group of women 45 to 65 who actually get what midlife feels like.

No calorie counting. No sad salads. No shame.

Or, if you already know you want more than 5 days, your private 12 Days thank-you link for our **6 Habits in 6 Weeks coaching program** is still open at **$597** (half off the $1,200 list price). That private rate expires **Friday, Jan 29 at 11:59 PM MT** and does not come back.

If you are on the fence about the 6-week program and want to talk it through first, you can also book a free 30-minute Reset Call with us at mindandbodyresetcoach.com/book. No pressure, just honest answers.

See you Monday,
Lee Anne & Sara`,
    ctaLabel: "Join the 5-Day Belly Reset ($9.99)",
    ctaKind: "belly-reset",
    secondaryCtaLabel: "Use my private $597 Kickstart link",
    secondaryCtaKind: "kickstart",
    imageFile: "lee-anne-sara.jpg",
    imageAlt: "Lee Anne Chapman and Sara Graham of Mind and Body Reset",
    imageWidth: 1200,
    imageHeight: 1097,
  },
  {
    emailKey: "remarketing-4",
    step: 3,
    sendDate: "2027-01-27",
    sendWindow: "evening",
    sendLabel: "Wed, Jan 27, 2027 · evening",
    subject: "48 hours left on your private $597 link",
    preview: "Your 50% off New Year's Kickstart rate for 6 Habits in 6 Weeks closes Friday night.",
    body: `Hi {first_name},

Quick heads-up: your private 12 Days thank-you link for our **6 Habits in 6 Weeks coaching program** closes in 48 hours, on **Friday, Jan 29 at 11:59 PM MT**.

After Friday night, the program returns to its regular $1,200 price, and this $597 New Year's Kickstart rate does not come back.

If you have been thinking about getting real help with food noise, midlife belly fat, afternoon crashes, and habits that actually last, pause for a second and imagine 6 weeks from now. Imagine sitting down to dinner without negotiating with yourself in your head. Imagine waking up with steadier energy and knowing exactly how to feed and move your body in this season of life.

That is what we build together in 6 Habits in 6 Weeks. No meal plans to obsess over, no all-or-nothing rules, and no doing it alone.

Have questions before you decide? Grab a free 30-minute Reset Call before Friday at mindandbodyresetcoach.com/book. We will help you figure out if this is the right fit, with zero pressure.

Lee Anne & Sara`,
    ctaLabel: "Claim My $597 Kickstart Spot",
    ctaKind: "kickstart",
    secondaryCtaLabel: "Book a free 30-minute Reset Call",
    secondaryCtaKind: "book",
    imageFile: "new-year-kickstart.jpg",
    imageAlt: "A quiet morning with an open notebook and a mug of tea",
    imageWidth: 1200,
    imageHeight: 675,
  },
  {
    emailKey: "remarketing-5",
    step: 4,
    sendDate: "2027-01-29",
    sendWindow: "morning",
    sendLabel: "Fri, Jan 29, 2027 · morning",
    subject: "Ends tonight at 11:59 PM MT",
    preview: "Final hours for your private 50% off link to 6 Habits in 6 Weeks ($597 instead of $1,200).",
    body: `Hi {first_name},

This is our final email about your private 12 Days offer.

Tonight at **11:59 PM MT**, your private **$597 New Year's Kickstart link** for the 6 Habits in 6 Weeks coaching program closes for good. Tomorrow morning, the price is back to $1,200.

We are not here to twist your arm. If now is not the right season for you, we respect that completely, and we are still cheering you on.

If you have been waiting for a sign to stop doing this by yourself, this is it. You do not need another diet or more willpower. You need a plan built for a midlife body and two coaches in your corner for the next 6 weeks.

Click below before midnight Mountain Time to lock in $597.

Warmly,
Lee Anne & Sara`,
    ctaLabel: "Lock In My $597 Spot Before Midnight",
    ctaKind: "kickstart",
    secondaryCtaLabel: null,
    secondaryCtaKind: null,
    imageFile: "new-year-kickstart.jpg",
    imageAlt: "A quiet morning with an open notebook and a mug of tea",
    imageWidth: 1200,
    imageHeight: 675,
  },
];

export function remarketingDefaultByStep(step: number): RemarketingEmailDefault {
  return REMARKETING_EMAIL_DEFAULTS[step] ?? REMARKETING_EMAIL_DEFAULTS[0];
}

/** Previous seeded copy, used only to upgrade rows that still match the old default. */
const REMARKETING_PREVIOUS_REPLACEMENTS: Array<[string, string]> = [
  ["6 Habits in 6 Weeks coaching program", "6-week RECLAIM coaching program"],
  ["6 Habits in 6 Weeks program", "6-week RECLAIM program"],
  ["6 Habits in 6 Weeks spot", "6-week RECLAIM spot"],
  ["6 Habits in 6 Weeks for $597", "6-week RECLAIM for $597"],
  ["$597 Kickstart link", "$597 RECLAIM link"],
  ["6 Habits in 6 Weeks closes", "6-week RECLAIM closes"],
  ["build together in 6 Habits in 6 Weeks", "build together in RECLAIM"],
  ["Claim My $597 Kickstart Spot", "Claim My $597 RECLAIM Spot"],
  ["6 Habits in 6 Weeks ($597", "6-week RECLAIM ($597"],
];

function restorePreviousRemarketingCopy(value: string | null): string | null {
  if (value == null) return null;
  let next = value;
  for (const [current, previous] of REMARKETING_PREVIOUS_REPLACEMENTS) {
    next = next.split(current).join(previous);
  }
  return next;
}

export const REMARKETING_EMAIL_PREVIOUS_DEFAULTS = REMARKETING_EMAIL_DEFAULTS.map((email) => ({
  emailKey: email.emailKey,
  subject: restorePreviousRemarketingCopy(email.subject) ?? email.subject,
  preview: restorePreviousRemarketingCopy(email.preview) ?? email.preview,
  body: restorePreviousRemarketingCopy(email.body) ?? email.body,
  ctaLabel: restorePreviousRemarketingCopy(email.ctaLabel) ?? email.ctaLabel,
  secondaryCtaLabel: restorePreviousRemarketingCopy(email.secondaryCtaLabel),
}));

export function emailImageUrl(file: string): string {
  return `${SITE_URL}/email/belly-reset/${file}`;
}

export function bookPageUrl(): string {
  return `${SITE_URL}/book`;
}

export type RemarketingMergeValues = {
  first_name: string;
  kickstart_link: string;
  belly_reset_link: string;
  book_link: string;
  app_link: string;
  facebook_link: string;
};

export function sampleRemarketingMergeValues(): RemarketingMergeValues {
  return {
    first_name: "Mia",
    kickstart_link: kickstartEnrollUrl("sample-12-days-token"),
    belly_reset_link: bellyResetPageUrl(),
    book_link: bookPageUrl(),
    app_link: "",
    facebook_link: "",
  };
}

const OPTIONAL_TAGS = new Set(["app_link", "facebook_link"]);

export function omitEmptyOptionalSentences(text: string, values: RemarketingMergeValues): string {
  const lines = text.split("\n");
  const kept: string[] = [];
  for (const line of lines) {
    const tags = [...line.matchAll(/\{([a-z0-9_]+)\}/gi)].map((m) => m[1]);
    const missingOptional = tags.some((tag) => OPTIONAL_TAGS.has(tag) && !values[tag as keyof RemarketingMergeValues]?.trim());
    if (missingOptional) continue;
    kept.push(line);
  }
  return kept.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function fillMergeTags(text: string, values: RemarketingMergeValues): string {
  return text.replace(/\{([a-z0-9_]+)\}/gi, (full, tag: string) => {
    const value = values[tag as keyof RemarketingMergeValues];
    return typeof value === "string" && value.trim() ? value : full;
  });
}

export function unfilledMergeTags(text: string): string[] {
  return [...text.matchAll(/\{([a-z0-9_]+)\}/gi)].map((m) => m[1]);
}

/** Never send bracket notes, PLACEHOLDER text, or an unfilled {tag}. */
export function emailSendBlockedReason(text: string): string | null {
  if (text.includes("[")) return "bracket";
  if (/PLACEHOLDER/i.test(text)) return "placeholder";
  if (unfilledMergeTags(text).length > 0) return "unfilled-tag";
  return null;
}

export function kickstartOfferEnded(nowMountainLocal: string, deadlineLocal = KICKSTART_DEFAULT_DEADLINE): boolean {
  return nowMountainLocal > deadlineLocal;
}

export function mountainHour(nowMountainLocal: string): number {
  const hour = Number(nowMountainLocal.slice(11, 13));
  return Number.isFinite(hour) ? hour : 0;
}

export function remarketingSendWindowOpen(opts: {
  today: string;
  nowMountainLocal: string;
  sendDate: string;
  sendWindow: RemarketingWindow;
}): boolean {
  if (opts.today !== opts.sendDate) return false;
  const hour = mountainHour(opts.nowMountainLocal);
  return opts.sendWindow === "evening" ? hour >= 17 : hour >= 8;
}

export function dueRemarketingSteps(opts: {
  today: string;
  nowMountainLocal: string;
  sentSteps: Iterable<number>;
}): number[] {
  const sent = new Set(opts.sentSteps);
  const due: number[] = [];
  for (const email of REMARKETING_EMAIL_DEFAULTS) {
    if (sent.has(email.step)) continue;
    if (
      remarketingSendWindowOpen({
        today: opts.today,
        nowMountainLocal: opts.nowMountainLocal,
        sendDate: email.sendDate,
        sendWindow: email.sendWindow,
      })
    ) {
      due.push(email.step);
    }
  }
  return due;
}

export type ChristmasKickstartRecord = {
  email: string;
  token: string | null;
  usedAt: Date | string | null;
};

export function evaluateChristmasKickstartLink(opts: {
  token: string | null | undefined;
  email: string | null | undefined;
  record: ChristmasKickstartRecord | null;
  offerEnded: boolean;
}): { ok: true } | { ok: false; reason: "missing" | "wrong-person" | "used" | "expired" } {
  const token = opts.token?.trim() ?? "";
  const email = opts.email?.trim().toLowerCase() ?? "";
  if (!token || !email || !opts.record) return { ok: false, reason: "missing" };
  if ((opts.record.token ?? "") !== token) return { ok: false, reason: "missing" };
  if (opts.record.email.trim().toLowerCase() !== email) return { ok: false, reason: "wrong-person" };
  if (opts.record.usedAt) return { ok: false, reason: "used" };
  if (opts.offerEnded) return { ok: false, reason: "expired" };
  return { ok: true };
}

export function ctaUrlForKind(kind: RemarketingCtaKind, values: RemarketingMergeValues): string {
  if (kind === "kickstart") return values.kickstart_link;
  if (kind === "book") return values.book_link;
  return values.belly_reset_link;
}
