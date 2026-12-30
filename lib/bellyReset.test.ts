import { describe, expect, it } from "vitest";
import {
  BELLY_RESET_COPY,
  BELLY_RESET_DAYS,
  BELLY_RESET_DEFAULT_START,
  BELLY_RESET_INCLUDED,
  BELLY_RESET_TRACK_PREVIEW,
  DEFAULT_RAMP_GOALS,
  bellyResetCopyLooksUnfinished,
  BELLY_RESET_FIVE_FOR_FIVE_TAG,
  BELLY_RESET_SEGMENT,
  RAMP_DEFAULT_END,
  RAMP_DEFAULT_START,
  bellyResetEndDate,
  checkoutPaymentConfirmed,
  emailFromStripeCheckout,
  firstNameFromStripeCheckout,
  dueBellyResetSteps,
  evaluateKickstartLink,
  personalRampDayIndex,
  emptyCheckins,
  formatBellyResetRange,
  isFiveForFive,
  parseBellyType,
  parseScorecard,
  rampDayIndex,
  referralRewardEarned,
  tagsForSignup,
} from "@shared/bellyReset";
import { reclaimQuote } from "@shared/programPricing";
import { bellyResetCheckoutClosedMessage, isBellyResetStripeConfigured } from "../server/bellyResetCheckout";
import { pickRandomWinner } from "../server/bellyReset";

describe("parseBellyType", () => {
  it("keeps quiz tags from ?belly_type=", () => {
    expect(parseBellyType("belly-hormone")).toBe("belly-hormone");
    expect(parseBellyType("belly-gut")).toBe("belly-gut");
  });
});

describe("tagsForSignup", () => {
  it("stores the challenge segment and Belly Type", () => {
    expect(tagsForSignup({ bellyType: "belly-gut" })).toEqual([BELLY_RESET_SEGMENT, "belly-gut"]);
  });

  it("adds the 5-for-5 check-in tag", () => {
    expect(
      tagsForSignup({
        bellyType: "belly-hormone",
        existing: [BELLY_RESET_SEGMENT, "belly-hormone"],
        fiveForFive: true,
      })
    ).toEqual([BELLY_RESET_SEGMENT, "belly-hormone", BELLY_RESET_FIVE_FOR_FIVE_TAG]);
  });
});

describe("Daily 3 and scorecard", () => {
  it("marks 5-for-5 only when every day is complete", () => {
    const checkins = emptyCheckins();
    expect(isFiveForFive(checkins)).toBe(false);
    for (const day of checkins.days) {
      day.fuel = true;
      day.move = true;
      day.reset = true;
    }
    expect(isFiveForFive(checkins)).toBe(true);
  });

  it("saves a 1-10 body awareness scorecard", () => {
    expect(parseScorecard({ energy: 7, sleep: 6, cravings: 4, bloating: 5, mood: 8 })).toEqual({
      energy: 7,
      sleep: 6,
      cravings: 4,
      bloating: 5,
      mood: 8,
    });
  });
});

describe("challenge calendar", () => {
  it("defaults to January 18–22, 2027 and ramp-up January 4–17", () => {
    expect(BELLY_RESET_DEFAULT_START).toBe("2027-01-18");
    expect(bellyResetEndDate(BELLY_RESET_DEFAULT_START)).toBe("2027-01-22");
    expect(formatBellyResetRange(BELLY_RESET_DEFAULT_START)).toContain("January 18, 2027");
    expect(RAMP_DEFAULT_START).toBe("2027-01-04");
    expect(RAMP_DEFAULT_END).toBe("2027-01-17");
    expect(rampDayIndex("2027-01-04", RAMP_DEFAULT_START)).toBe(1);
    expect(rampDayIndex("2027-01-03", RAMP_DEFAULT_START)).toBeNull();
  });

  it("sends Day 1 on Jan 18 and the post-challenge email on Jan 23", () => {
    expect(
      dueBellyResetSteps({
        today: "2027-01-18",
        startDate: "2027-01-18",
        signupDate: "2027-01-10",
        sentSteps: [0],
      })
    ).toEqual([1]);
    expect(
      dueBellyResetSteps({
        today: "2027-01-23",
        startDate: "2027-01-18",
        signupDate: "2027-01-10",
        sentSteps: [0, 1, 2, 3, 4, 5],
      })
    ).toEqual([6]);
  });
});

describe("paid enrollment gate", () => {
  it("enrolls only after Stripe confirms payment", () => {
    expect(
      checkoutPaymentConfirmed({
        payment_status: "unpaid",
        metadata: { product: "belly_reset" },
      })
    ).toBe(false);
    expect(
      checkoutPaymentConfirmed({
        payment_status: "paid",
        metadata: { product: "belly_reset" },
      })
    ).toBe(true);
  });
});

describe("Stripe checkout identity", () => {
  it("prefers the First name custom field, then the customer name, then friend", () => {
    expect(
      firstNameFromStripeCheckout({
        custom_fields: [{ key: "firstname", text: { value: "Mia Chen" } }],
        customer_details: { name: "Someone Else" },
      })
    ).toBe("Mia");
    expect(firstNameFromStripeCheckout({ customer_details: { name: "Sara Graham" } })).toBe("Sara");
    expect(firstNameFromStripeCheckout({})).toBe("friend");
  });

  it("reads the Stripe email from customer details", () => {
    expect(
      emailFromStripeCheckout({
        customer_details: { email: "Mia@Example.com" },
        metadata: { customer_email: "other@example.com" },
      })
    ).toBe("mia@example.com");
  });
});

describe("checkout fail-closed", () => {
  it("stays closed without a Stripe secret", () => {
    expect(isBellyResetStripeConfigured("")).toBe(false);
    expect(bellyResetCheckoutClosedMessage()).toMatch(/short pause/);
    expect(bellyResetCheckoutClosedMessage().toLowerCase()).not.toContain("stripe");
  });
});

describe("Kickstart price math", () => {
  it("charges $1,200 list and $597 for paid participants", () => {
    expect(reclaimQuote(false).fullPrice).toBe(1200);
    expect(reclaimQuote(false).balancePrice).toBe(1000);
    expect(reclaimQuote(true).fullPrice).toBe(597);
    expect(reclaimQuote(true).balancePrice).toBe(397);
    expect(reclaimQuote(true).fullCents).toBe(59700);
    expect(reclaimQuote(false).fullCents).toBe(120000);
  });
});

describe("Kickstart single-use links", () => {
  const record = {
    email: "mia@example.com",
    paidAt: new Date(),
    kickstartToken: "tok_mia_unique",
    kickstartUsedAt: null,
  };

  it("accepts the participant's unused token", () => {
    expect(evaluateKickstartLink({ token: "tok_mia_unique", email: "mia@example.com", record })).toEqual({ ok: true });
  });

  it("rejects a different person using someone else's link", () => {
    expect(
      evaluateKickstartLink({ token: "tok_mia_unique", email: "other@example.com", record })
    ).toEqual({ ok: false, reason: "wrong-person" });
  });

  it("rejects a link after it has been used to buy", () => {
    expect(
      evaluateKickstartLink({
        token: "tok_mia_unique",
        email: "mia@example.com",
        record: { ...record, kickstartUsedAt: new Date() },
      })
    ).toEqual({ ok: false, reason: "used" });
  });
});

describe("paid challenge ramp-up starts immediately", () => {
  it("starts day 1 on the paid signup day, without waiting for Jan 17", () => {
    expect(personalRampDayIndex("2026-12-29", "2026-12-29")).toBe(1);
    expect(personalRampDayIndex("2027-01-04", "2026-12-29")).toBe(7);
    expect(personalRampDayIndex("2027-01-11", "2026-12-29")).toBe(14);
  });
});

describe("referrals and giveaways", () => {
  it("awards the referral reward at 5 paid referrals", () => {
    expect(referralRewardEarned(4)).toBe(false);
    expect(referralRewardEarned(5)).toBe(true);
  });

  it("draws a random winner from the day's entries", () => {
    const winner = pickRandomWinner(["a", "b", "c"], () => 1);
    expect(winner).toBe("b");
    expect(pickRandomWinner([])).toBeNull();
  });
});

describe("warm-up emails", () => {
  it("ships 14 finished daily notes with no unfinished markers", () => {
    expect(DEFAULT_RAMP_GOALS).toHaveLength(14);
    const subjects = DEFAULT_RAMP_GOALS.map((goal) => goal.subject);
    expect(new Set(subjects).size).toBe(14);
    for (const goal of DEFAULT_RAMP_GOALS) {
      expect(bellyResetCopyLooksUnfinished(goal.subject, goal.body, goal.weekChallenge)).toBe(false);
      expect(goal.subject.toLowerCase()).not.toContain("placeholder");
      expect(goal.body.toLowerCase()).not.toContain("placeholder");
    }
    expect(DEFAULT_RAMP_GOALS[0]?.weekChallenge).toContain("Water");
    expect(DEFAULT_RAMP_GOALS[7]?.weekChallenge).toContain("Movement");
  });

  it("flags unfinished developer copy before it can be sent", async () => {
    expect(bellyResetCopyLooksUnfinished("[PLACEHOLDER] Ramp-up Day 1: Water week")).toBe(true);
    expect(bellyResetCopyLooksUnfinished("Today's note", "[PLACEHOLDER — still drafting]")).toBe(true);
    expect(bellyResetCopyLooksUnfinished("Warm-up Day 1: a glass of water before coffee")).toBe(false);
    const { readFileSync } = await import("node:fs");
    const sender = readFileSync(new URL("../server/bellyReset.ts", import.meta.url), "utf8");
    expect(sender).toContain("bellyResetCopyLooksUnfinished(goal.subject, goal.body, goal.weekChallenge)");
    expect(sender).toContain("skipped unfinished warm-up email");
  });
});

describe("required landing copy", () => {
  it("keeps Sara Graham, paid CTA, and disclaimers", () => {
    expect(BELLY_RESET_COPY.cta).toContain("$9.99");
    expect(BELLY_RESET_COPY.hosts).toContain("Lee Anne Chapman");
    expect(BELLY_RESET_COPY.hosts).toContain("Sara Graham");
    expect(BELLY_RESET_COPY.hosts).not.toContain("Sara Chapman");
    expect(BELLY_RESET_COPY.medical).toContain("education, not medical advice");
    expect(JSON.stringify(BELLY_RESET_COPY).toLowerCase()).not.toContain("waist");
  });
});

describe("public Belly Reset page", () => {
  it("keeps visitor-facing copy free of internal notes and the private Kickstart price", async () => {
    const { readFileSync } = await import("node:fs");
    const files = [
      "app/belly-reset/BellyResetClient.tsx",
      "app/belly-reset/BellyResetMemberHub.tsx",
      "app/belly-reset/page.tsx",
      "components/FormHoneypot.tsx",
      "shared/bellyReset.ts",
      "server/emails/bellyReset.ts",
      "server/emails/bellyResetExtras.ts",
      "server/bellyResetCheckout.ts",
    ];
    const visible = files
      .map((file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8"))
      .join("\n")
      .replace(/placeholder=(["'`])[\s\S]*?\1/g, "")
      .replace(/placeholder=\{[^}]+\}/g, "");
    for (const banned of ["Admin", "placeholder", "Stripe only", "editable", "$597"]) {
      expect(visible, `public copy should not include ${banned}`).not.toContain(banned);
    }
    expect(visible).toContain("It's not what you think.");
    expect(visible).toContain("Lee Anne Chapman");
    expect(visible).toContain("Sara Graham");
    const publicPage = readFileSync(new URL("../app/belly-reset/BellyResetClient.tsx", import.meta.url), "utf8");
    expect(publicPage).toContain("warmup-first-name");
    expect(publicPage).toContain("warmup-email");
    expect(publicPage).toContain("Join the free warm-up");
    expect(publicPage).not.toContain("doors are open");
    expect(publicPage).not.toContain("Day 0/1 scorecard");
    expect(publicPage).not.toContain("Day 5 scorecard");
  });

  it("hides day truths and actions on the public sales page", async () => {
    const { readFileSync } = await import("node:fs");
    const publicPage = readFileSync(new URL("../app/belly-reset/BellyResetClient.tsx", import.meta.url), "utf8");
    const publicCopy = [
      publicPage,
      JSON.stringify(BELLY_RESET_COPY),
      JSON.stringify(BELLY_RESET_INCLUDED),
      JSON.stringify(BELLY_RESET_TRACK_PREVIEW),
    ]
      .join("\n")
      .toLowerCase();

    expect(publicPage).not.toContain("day.truth");
    expect(publicPage).not.toContain("day.practice");
    expect(publicPage).not.toContain("Revealed on Day");
    expect(publicPage).toContain("BELLY_RESET_COPY.dayUnlock");
    expect(publicPage).toContain("startCheckout");
    expect(publicPage).not.toContain('href="#signup"');
    expect(publicPage).not.toContain("belly-first-name");
    expect(publicPage).not.toContain("belly-email");
    expect(BELLY_RESET_COPY.dayUnlock).toBe("Join now to unlock");
    expect(publicPage).toContain("BELLY_RESET_COPY.dayLockCuriosity");
    expect(BELLY_RESET_COPY.dayLockCuriosity).toContain("truth behind each myth");

    for (const giveaway of [
      "fiber gap",
      "food noise",
      "other half",
      "smarter minutes",
      "your sleep",
      "fiber gap test",
      "10-minute pause",
      "japanese walk",
    ]) {
      expect(publicCopy, `public sales page should not give away ${giveaway}`).not.toContain(giveaway);
    }
  });

  it("keeps the full day truths and actions for paying members", async () => {
    const { readFileSync } = await import("node:fs");
    expect(BELLY_RESET_DAYS.map((day) => day.truth)).toEqual([
      "It's not protein. It's your fiber gap.",
      "It's not willpower. It's food noise.",
      "It's not eating less. It's eating the other half.",
      "It's not more steps. It's smarter minutes.",
      "It's not your age. It's your sleep.",
    ]);
    expect(BELLY_RESET_DAYS.map((day) => day.practice)).toEqual([
      "Fiber Gap Test",
      "10-Minute Pause",
      "Full Plate: protein + fiber + color",
      "30-min Japanese walk + 2 strength moves",
      "Phone down 30 min before bed + rescore",
    ]);
    const memberHub = readFileSync(new URL("../app/belly-reset/BellyResetMemberHub.tsx", import.meta.url), "utf8");
    const emails = readFileSync(new URL("../server/emails/bellyReset.ts", import.meta.url), "utf8");
    expect(memberHub).toContain("day.practice");
    expect(emails).toContain("day.truth");
    expect(emails).toContain("day.practice");
  });
});
