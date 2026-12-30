import { describe, expect, it } from "vitest";
import {
  KICKSTART_DEFAULT_DEADLINE,
  REMARKETING_EMAIL_DEFAULTS,
  dueRemarketingSteps,
  emailSendBlockedReason,
  evaluateChristmasKickstartLink,
  kickstartOfferEnded,
  sampleRemarketingMergeValues,
} from "@shared/bellyResetRemarketing";
import { renderDefaultRemarketingEmail } from "../server/emails/bellyResetRemarketing";

describe("12 Days remarketing defaults", () => {
  it("seeds the five approved calendar emails", () => {
    expect(REMARKETING_EMAIL_DEFAULTS.map((email) => email.sendDate)).toEqual([
      "2027-01-02",
      "2027-01-08",
      "2027-01-14",
      "2027-01-27",
      "2027-01-29",
    ]);
    expect(REMARKETING_EMAIL_DEFAULTS[3].sendWindow).toBe("evening");
  });

  it("renders every email with empty optional settings and no brackets, PLACEHOLDER, or unfilled tags", () => {
    const values = sampleRemarketingMergeValues();
    expect(values.app_link).toBe("");
    expect(values.facebook_link).toBe("");
    for (const email of REMARKETING_EMAIL_DEFAULTS) {
      const rendered = renderDefaultRemarketingEmail(email.step, values);
      const blob = `${rendered.subject}\n${rendered.previewText}\n${rendered.html}\n${rendered.text}`;
      expect(blob).not.toContain("[");
      expect(blob.toUpperCase()).not.toContain("PLACEHOLDER");
      expect(blob).not.toMatch(/\{[a-z0-9_]+\}/i);
      expect(emailSendBlockedReason(blob)).toBeNull();
      expect(rendered.html).toContain(email.imageFile);
      expect(rendered.html).toContain(`alt="${email.imageAlt}"`);
      expect(rendered.subject).toBe(email.subject);
    }
  });

  it("blocks send when a bracket note, PLACEHOLDER, or unfilled tag remains", () => {
    expect(emailSendBlockedReason("Hello [Carter to insert]")).toBe("bracket");
    expect(emailSendBlockedReason("PLACEHOLDER copy")).toBe("placeholder");
    expect(emailSendBlockedReason("Hi {first_name}")).toBe("unfilled-tag");
  });
});

describe("12 Days send calendar", () => {
  it("does not send on boot before the first date", () => {
    expect(
      dueRemarketingSteps({
        today: "2026-12-29",
        nowMountainLocal: "2026-12-29T10:00",
        sentSteps: [],
      })
    ).toEqual([]);
  });

  it("does not backlog a missed date", () => {
    expect(
      dueRemarketingSteps({
        today: "2027-01-03",
        nowMountainLocal: "2027-01-03T10:00",
        sentSteps: [],
      })
    ).toEqual([]);
  });

  it("sends only the email for that calendar date and window", () => {
    expect(
      dueRemarketingSteps({
        today: "2027-01-02",
        nowMountainLocal: "2027-01-02T08:00",
        sentSteps: [],
      })
    ).toEqual([0]);
    expect(
      dueRemarketingSteps({
        today: "2027-01-27",
        nowMountainLocal: "2027-01-27T12:00",
        sentSteps: [],
      })
    ).toEqual([]);
    expect(
      dueRemarketingSteps({
        today: "2027-01-27",
        nowMountainLocal: "2027-01-27T17:00",
        sentSteps: [],
      })
    ).toEqual([3]);
  });

  it("does not send the same step twice", () => {
    expect(
      dueRemarketingSteps({
        today: "2027-01-02",
        nowMountainLocal: "2027-01-02T09:00",
        sentSteps: [0],
      })
    ).toEqual([]);
  });
});

describe("12 Days Kickstart tokens and deadline", () => {
  const record = { email: "mia@example.com", token: "tok_mia_12days", usedAt: null };

  it("accepts that person's unused token before the deadline", () => {
    expect(
      evaluateChristmasKickstartLink({
        token: "tok_mia_12days",
        email: "mia@example.com",
        record,
        offerEnded: false,
      })
    ).toEqual({ ok: true });
  });

  it("refuses a different person", () => {
    expect(
      evaluateChristmasKickstartLink({
        token: "tok_mia_12days",
        email: "other@example.com",
        record,
        offerEnded: false,
      })
    ).toEqual({ ok: false, reason: "wrong-person" });
  });

  it("refuses a used token", () => {
    expect(
      evaluateChristmasKickstartLink({
        token: "tok_mia_12days",
        email: "mia@example.com",
        record: { ...record, usedAt: new Date() },
        offerEnded: false,
      })
    ).toEqual({ ok: false, reason: "used" });
  });

  it("expires after Friday Jan 29, 2027 11:59 PM MT", () => {
    expect(kickstartOfferEnded("2027-01-29T23:59", KICKSTART_DEFAULT_DEADLINE)).toBe(false);
    expect(kickstartOfferEnded("2027-01-30T00:00", KICKSTART_DEFAULT_DEADLINE)).toBe(true);
    expect(
      evaluateChristmasKickstartLink({
        token: "tok_mia_12days",
        email: "mia@example.com",
        record,
        offerEnded: true,
      })
    ).toEqual({ ok: false, reason: "expired" });
  });
});
