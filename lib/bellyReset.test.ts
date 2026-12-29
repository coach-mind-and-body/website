import { describe, expect, it } from "vitest";
import {
  BELLY_RESET_COPY,
  BELLY_RESET_DEFAULT_START,
  BELLY_RESET_FIVE_FOR_FIVE_TAG,
  BELLY_RESET_SEGMENT,
  RAMP_DEFAULT_END,
  RAMP_DEFAULT_START,
  bellyResetEndDate,
  checkoutPaymentConfirmed,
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

describe("checkout fail-closed", () => {
  it("stays closed without a Stripe secret", () => {
    expect(isBellyResetStripeConfigured("")).toBe(false);
    expect(bellyResetCheckoutClosedMessage()).toMatch(/Stripe is configured/);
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

describe("required landing copy", () => {
  it("keeps Sara Graham, paid CTA, and disclaimers", () => {
    expect(BELLY_RESET_COPY.cta).toContain("$9.99");
    expect(BELLY_RESET_COPY.hosts).toContain("Sara Graham");
    expect(BELLY_RESET_COPY.hosts).not.toContain("Sara Chapman");
    expect(BELLY_RESET_COPY.medical).toContain("education, not medical advice");
    expect(JSON.stringify(BELLY_RESET_COPY).toLowerCase()).not.toContain("waist");
  });
});
