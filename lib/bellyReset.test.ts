import { describe, expect, it } from "vitest";
import {
  BELLY_RESET_COPY,
  BELLY_RESET_DEFAULT_START,
  BELLY_RESET_FIVE_FOR_FIVE_TAG,
  BELLY_RESET_SEGMENT,
  bellyResetEndDate,
  dueBellyResetSteps,
  emptyCheckins,
  formatBellyResetRange,
  isFiveForFive,
  parseBellyType,
  tagsForSignup,
} from "@shared/bellyReset";

describe("parseBellyType", () => {
  it("keeps quiz tags from ?belly_type=", () => {
    expect(parseBellyType("belly-hormone")).toBe("belly-hormone");
    expect(parseBellyType("belly-cortisol")).toBe("belly-cortisol");
    expect(parseBellyType("belly-gut")).toBe("belly-gut");
    expect(parseBellyType("belly-foodnoise")).toBe("belly-foodnoise");
    expect(parseBellyType("belly-perfectstorm")).toBe("belly-perfectstorm");
  });

  it("accepts short aliases and ignores junk", () => {
    expect(parseBellyType("food-noise")).toBe("belly-foodnoise");
    expect(parseBellyType("perfect_storm")).toBe("belly-perfectstorm");
    expect(parseBellyType("not-a-type")).toBeNull();
    expect(parseBellyType("")).toBeNull();
  });
});

describe("tagsForSignup", () => {
  it("stores the challenge segment and Belly Type", () => {
    expect(tagsForSignup({ bellyType: "belly-gut" })).toEqual([
      BELLY_RESET_SEGMENT,
      "belly-gut",
    ]);
  });

  it("adds the 5-for-5 check-in tag without dropping earlier tags", () => {
    expect(
      tagsForSignup({
        bellyType: "belly-hormone",
        existing: [BELLY_RESET_SEGMENT, "belly-hormone"],
        fiveForFive: true,
      })
    ).toEqual([BELLY_RESET_SEGMENT, "belly-hormone", BELLY_RESET_FIVE_FOR_FIVE_TAG]);
  });
});

describe("Daily 3 check-ins", () => {
  it("marks 5-for-5 only when every day has Fuel, Move, and Reset", () => {
    const checkins = emptyCheckins();
    expect(isFiveForFive(checkins)).toBe(false);
    for (const day of checkins.days) {
      day.fuel = true;
      day.move = true;
      day.reset = true;
    }
    expect(isFiveForFive(checkins)).toBe(true);
    checkins.days[4].reset = false;
    expect(isFiveForFive(checkins)).toBe(false);
  });
});

describe("challenge calendar", () => {
  it("defaults to January 4–8, 2027", () => {
    expect(BELLY_RESET_DEFAULT_START).toBe("2027-01-04");
    expect(bellyResetEndDate(BELLY_RESET_DEFAULT_START)).toBe("2027-01-08");
    expect(formatBellyResetRange(BELLY_RESET_DEFAULT_START)).toContain("January 4, 2027");
    expect(formatBellyResetRange(BELLY_RESET_DEFAULT_START)).toContain("January 8, 2027");
  });

  it("sends Day 1–5 only after signup and on or after each challenge date", () => {
    expect(
      dueBellyResetSteps({
        today: "2027-01-03",
        startDate: "2027-01-04",
        signupDate: "2026-12-24",
        sentSteps: [0],
      })
    ).toEqual([]);

    expect(
      dueBellyResetSteps({
        today: "2027-01-04",
        startDate: "2027-01-04",
        signupDate: "2026-12-24",
        sentSteps: [0],
      })
    ).toEqual([1]);

    expect(
      dueBellyResetSteps({
        today: "2027-01-06",
        startDate: "2027-01-04",
        signupDate: "2027-01-06",
        sentSteps: [0],
      })
    ).toEqual([3]);
  });
});

describe("required landing copy", () => {
  it("uses the approved headline, CTA, hosts, and disclaimers", () => {
    expect(BELLY_RESET_COPY.headline).toBe("The 5-Day Belly Reset. (It's not what you think.)");
    expect(BELLY_RESET_COPY.cta).toBe("Start My Belly Reset, Free");
    expect(BELLY_RESET_COPY.hosts).toContain("Sara Graham");
    expect(BELLY_RESET_COPY.hosts).not.toContain("Sara Chapman");
    expect(BELLY_RESET_COPY.fullness.toLowerCase()).toContain("fullness hormone");
    expect(BELLY_RESET_COPY.fullness.toLowerCase()).not.toContain("ozempic");
    expect(BELLY_RESET_COPY.medical).toContain("education, not medical advice");
  });
});
