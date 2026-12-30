import { describe, expect, it } from "vitest";
import { BELLY_TYPES } from "@shared/bellyReset";
import { bellyTypePersonalLine, buildBellyResetEmail } from "./bellyReset";
import { buildRampUpEmail } from "./bellyResetExtras";
import { renderDefaultRemarketingEmail } from "./bellyResetRemarketing";
import { sampleRemarketingMergeValues } from "@shared/bellyResetRemarketing";

describe("Belly Reset emails", () => {
  it("builds Day 0 welcome with the body-awareness scorecard and Jan 18 dates", () => {
    const email = buildBellyResetEmail({
      step: 0,
      firstName: "Mia",
      bellyType: "belly-gut",
      startDate: "2027-01-18",
      referralCode: "abc123",
    });
    expect(email.html).toContain("energy, sleep, cravings, bloating, and mood");
    expect(email.html).toContain("January 18, 2027");
    expect(email.html).not.toContain("zip or button");
    expect(email.html).toContain("ref=abc123");
  });

  it("adds one personalized line per Belly Type on Days 1–5", () => {
    const lines = new Set<string>();
    for (const type of BELLY_TYPES) {
      const line = bellyTypePersonalLine(type, 1);
      lines.add(line);
      const email = buildBellyResetEmail({
        step: 1,
        firstName: "Mia",
        bellyType: type,
        startDate: "2027-01-18",
      });
      expect(email.html).toContain(line);
    }
    expect(lines.size).toBe(BELLY_TYPES.length);
  });

  it("bridges Day 5 and post-challenge to Kickstart, /book, and 6 Habits in 6 Weeks", () => {
    for (const step of [5, 6]) {
      const email = buildBellyResetEmail({
        step,
        firstName: "Mia",
        bellyType: "belly-cortisol",
        startDate: "2027-01-18",
        kickstartToken: "tok_mia_unique",
      });
      expect(email.html).toContain("/book");
      expect(email.html).toContain("$597");
      expect(email.html).toContain("kickstart=tok_mia_unique");
      expect(email.html).toContain("Sara");
    }
  });

  it("never uses forbidden names or claims", () => {
    for (const step of [0, 1, 2, 3, 4, 5, 6]) {
      const email = buildBellyResetEmail({
        step,
        firstName: "Mia",
        bellyType: "belly-perfectstorm",
        startDate: "2027-01-18",
      });
      const blob = `${email.subject}\n${email.html}\n${email.text}`.toLowerCase();
      expect(blob).not.toContain("sara chapman");
      expect(blob).not.toContain("sara giles");
      expect(blob).not.toContain("natural ozempic");
      expect(blob).toContain("education, not medical advice");
    }
  });

  it("points ramp-up and remarketing at the $9.99 challenge", () => {
    const ramp = buildRampUpEmail({
      firstName: "Mia",
      dayIndex: 1,
      subject: "[PLACEHOLDER] Water",
      body: "[PLACEHOLDER] Drink your water.",
    });
    expect(ramp.html).toContain("$9.99");
    const remarket = renderDefaultRemarketingEmail(0, sampleRemarketingMergeValues());
    expect(remarket.html).toContain("12 Days of Christmas");
    expect(remarket.subject).toBe("You did the 12 Days. Here is what comes next");
  });
});
