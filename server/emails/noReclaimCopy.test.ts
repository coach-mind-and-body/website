import { describe, expect, it } from "vitest";
import { RECLAIM_EMAILS } from "./reclaimSequence";
import { SNACK_HACK_EMAILS } from "./snackHackSequence";
import { SNACK_HACK_RECLAIM_OFFER_EMAILS } from "./snackHackReclaimOffer";
import { FOOD_QUIZ_NURTURE_EMAILS } from "./foodQuizNurture";
import { REAL_FOOD_RESET_DAY_EMAILS } from "./realFoodReset";
import { REAL_FOOD_RESET_OFFER_EMAILS } from "./realFoodResetOffer";
import { buildBellyResetEmail } from "./bellyReset";
import { renderDefaultRemarketingEmail } from "./bellyResetRemarketing";
import {
  REMARKETING_EMAIL_DEFAULTS,
  REMARKETING_EMAIL_PREVIOUS_DEFAULTS,
  sampleRemarketingMergeValues,
} from "@shared/bellyResetRemarketing";
import { buildDay42ReviewEmail } from "../day42Review";
import { buildWelcomeSetPasswordContent } from "../notifications";
import { HOLIDAY_ONBOARDING_EMAILS } from "./holidayOnboarding";
import { METABOLIC_ONBOARDING_EMAILS } from "./metabolicOnboarding";
import { FPU_EMAILS } from "./fpuNewsletters";

function visibleEmailCopy(value: string): string {
  return value
    .replace(/https?:\/\/[^\s"'<>]+/gi, " ")
    .replace(/mindandbodyresetcoach\.com\/[^\s"'<>]*/gi, " ")
    .replace(/\/reclaim(?:-invite)?(?:\/[^\s"'<>]*)?/gi, " ");
}

function assertNoReclaim(label: string, value: string) {
  const visible = visibleEmailCopy(value);
  expect(visible, label).not.toMatch(/reclaim/i);
  expect(visible, label).not.toMatch(/R\.E\.C\.L\.A\.I\.M/i);
}

describe("email templates and seeded defaults", () => {
  it("keeps reclaim out of sequence, transactional, and seeded email copy", () => {
    for (const build of RECLAIM_EMAILS) {
      const email = build("Mia");
      assertNoReclaim("6 week sequence", `${email.subject}\n${email.html}`);
    }
    for (const build of SNACK_HACK_EMAILS) {
      const email = build("Mia");
      assertNoReclaim("snack hack", `${email.subject}\n${email.html}`);
    }
    for (const build of SNACK_HACK_RECLAIM_OFFER_EMAILS) {
      const email = build("Mia");
      assertNoReclaim("snack hack offer", `${email.subject}\n${email.preview}\n${email.html}`);
    }
    for (const build of FOOD_QUIZ_NURTURE_EMAILS) {
      const email = build("Mia");
      assertNoReclaim("food quiz", `${email.subject}\n${email.html}`);
    }
    for (const build of REAL_FOOD_RESET_DAY_EMAILS) {
      const email = build("Mia");
      assertNoReclaim("real food reset", `${email.subject}\n${email.html}`);
    }
    for (const build of REAL_FOOD_RESET_OFFER_EMAILS) {
      const email = build("Mia");
      assertNoReclaim("real food reset offer", `${email.subject}\n${email.html}`);
    }
    for (const step of [0, 1, 2, 3, 4, 5, 6]) {
      const email = buildBellyResetEmail({
        step,
        firstName: "Mia",
        bellyType: "belly-cortisol",
        startDate: "2027-01-18",
        kickstartToken: "tok_mia",
      });
      assertNoReclaim(`belly reset step ${step}`, `${email.subject}\n${email.html}\n${email.text}`);
    }
    const values = sampleRemarketingMergeValues();
    for (const email of REMARKETING_EMAIL_DEFAULTS) {
      const rendered = renderDefaultRemarketingEmail(email.step, values);
      assertNoReclaim(
        email.emailKey,
        `${email.subject}\n${email.preview}\n${email.body}\n${email.ctaLabel}\n${email.secondaryCtaLabel ?? ""}\n${rendered.subject}\n${rendered.html}\n${rendered.text}`
      );
    }
    const day42 = buildDay42ReviewEmail("Mia");
    assertNoReclaim("day 42", `${day42.subject}\n${day42.html}\n${day42.text}`);
    const welcome = buildWelcomeSetPasswordContent({
      clientName: "Mia Stone",
      clientEmail: "mia@example.com",
      resetToken: "tok",
      program: "reclaim",
    });
    assertNoReclaim("welcome", `${welcome.subject}\n${welcome.htmlBody}\n${welcome.textBody}`);
    for (const build of HOLIDAY_ONBOARDING_EMAILS) {
      const email = build("Mia");
      assertNoReclaim("holiday", `${email.subject}\n${email.html}`);
    }
    for (const build of METABOLIC_ONBOARDING_EMAILS) {
      const email = build("Mia");
      assertNoReclaim("metabolic", `${email.subject}\n${email.html}`);
    }
    for (const build of FPU_EMAILS) {
      const email = build("Mia");
      assertNoReclaim("fpu", `${email.subject}\n${email.html}`);
    }
  });

  it("keeps the previous remarketing defaults so unchanged DB rows can be upgraded", () => {
    expect(REMARKETING_EMAIL_PREVIOUS_DEFAULTS).toHaveLength(REMARKETING_EMAIL_DEFAULTS.length);
    const changed = REMARKETING_EMAIL_PREVIOUS_DEFAULTS.filter((previous, index) => {
      const current = REMARKETING_EMAIL_DEFAULTS[index];
      return (
        previous.body !== current.body ||
        previous.preview !== current.preview ||
        previous.ctaLabel !== current.ctaLabel ||
        previous.secondaryCtaLabel !== current.secondaryCtaLabel
      );
    });
    expect(changed.length).toBeGreaterThan(0);
    expect(changed.some((row) => /RECLAIM/.test(`${row.body} ${row.preview} ${row.ctaLabel} ${row.secondaryCtaLabel}`))).toBe(
      true
    );
  });
});
