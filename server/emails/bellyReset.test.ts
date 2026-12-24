import { describe, expect, it } from "vitest";
import { BELLY_TYPES } from "@shared/bellyReset";
import { bellyTypePersonalLine, buildBellyResetEmail } from "./bellyReset";

describe("Belly Reset emails", () => {
  it("builds Day 0 welcome with the 60-second scorecard", () => {
    const email = buildBellyResetEmail({
      step: 0,
      firstName: "Mia",
      bellyType: "belly-gut",
      startDate: "2027-01-04",
    });
    expect(email.subject).toMatch(/scorecard/i);
    expect(email.html).toContain("60-second scorecard");
    expect(email.html).toContain("January 4, 2027");
    expect(email.html).toContain("Gut");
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
        startDate: "2027-01-04",
      });
      expect(email.html).toContain(line);
    }
    expect(lines.size).toBe(BELLY_TYPES.length);
  });

  it("bridges Day 5 to /book and 6-Week RECLAIM", () => {
    const email = buildBellyResetEmail({
      step: 5,
      firstName: "Mia",
      bellyType: "belly-cortisol",
      startDate: "2027-01-04",
    });
    expect(email.subject.toLowerCase()).toContain("doors are open");
    expect(email.html).toContain("/book");
    expect(email.html).toContain("/reclaim");
    expect(email.html).toContain("Sara");
  });

  it("never uses forbidden names or claims", () => {
    for (const step of [0, 1, 2, 3, 4, 5]) {
      const email = buildBellyResetEmail({
        step,
        firstName: "Mia",
        bellyType: "belly-perfectstorm",
        startDate: "2027-01-04",
      });
      const blob = `${email.subject}\n${email.html}\n${email.text}`.toLowerCase();
      expect(blob).not.toContain("sara chapman");
      expect(blob).not.toContain("natural ozempic");
      expect(blob).toContain("education, not medical advice");
    }
  });
});
