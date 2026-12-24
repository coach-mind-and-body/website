import { describe, expect, it } from "vitest";
import { buildDay42ReviewEmail, day42DueAt, isDay42Eligible } from "./day42Review";

const enrolledAt = new Date("2026-10-01T12:00:00.000Z");
const day42 = new Date("2026-11-12T12:00:00.000Z");
const enabledAt = new Date("2026-11-01T00:00:00.000Z");

describe("Day-42 eligibility and dedupe", () => {
  it("is due 42 days after RECLAIM enrollment when the program is not marked complete", () => {
    expect(day42DueAt({ enrolledAt }).toISOString()).toBe(day42.toISOString());
  });

  it("uses completedAt as graduation when Lee Anne marks the program done", () => {
    const completedAt = new Date("2026-11-08T18:00:00.000Z");
    expect(day42DueAt({ enrolledAt, completedAt }).toISOString()).toBe(completedAt.toISOString());
  });

  it("never sends while the admin toggle is off", () => {
    expect(
      isDay42Eligible({
        program: "reclaim",
        status: "completed",
        enrolledAt,
        completedAt: day42,
        enabled: false,
        enabledAt,
        alreadySent: false,
        now: new Date("2026-12-01T00:00:00.000Z"),
      })
    ).toBe(false);
  });

  it("skips historical graduates whose Day-42 date is before the toggle was first enabled", () => {
    expect(
      isDay42Eligible({
        program: "reclaim",
        status: "completed",
        enrolledAt: new Date("2026-06-01T00:00:00.000Z"),
        completedAt: new Date("2026-07-15T00:00:00.000Z"),
        enabled: true,
        enabledAt,
        alreadySent: false,
        now: new Date("2026-12-01T00:00:00.000Z"),
      })
    ).toBe(false);
  });

  it("sends once a graduate is due on or after enable, and never twice", () => {
    const base = {
      program: "reclaim" as const,
      status: "completed",
      enrolledAt,
      completedAt: new Date("2026-11-10T00:00:00.000Z"),
      enabled: true,
      enabledAt,
      now: new Date("2026-11-10T01:00:00.000Z"),
    };
    expect(isDay42Eligible({ ...base, alreadySent: false })).toBe(true);
    expect(isDay42Eligible({ ...base, alreadySent: true })).toBe(false);
  });

  it("does not email pending or cancelled enrollments, or other programs", () => {
    const shared = {
      enrolledAt,
      completedAt: day42,
      enabled: true,
      enabledAt,
      alreadySent: false,
      now: new Date("2026-12-01T00:00:00.000Z"),
    };
    expect(isDay42Eligible({ ...shared, program: "reclaim", status: "pending" })).toBe(false);
    expect(isDay42Eligible({ ...shared, program: "reclaim", status: "cancelled" })).toBe(false);
    expect(isDay42Eligible({ ...shared, program: "fpu", status: "completed" })).toBe(false);
  });
});

describe("Day-42 email copy", () => {
  it("celebrates 6 weeks and asks for a review, referral, and $29 membership", () => {
    const email = buildDay42ReviewEmail("Ava");
    expect(email.subject.toLowerCase()).toContain("6 weeks");
    expect(email.html).toContain("Ava");
    expect(email.html).toContain("/belly-quiz");
    expect(email.html).toContain("/book");
    expect(email.html).toContain("/membership");
    expect(email.html).toContain("$29");
    expect(email.html).toContain("Sara Graham");
    expect(email.html).not.toContain("Sara Chapman");
    expect(email.text).toContain("Lee Anne Chapman & Sara Graham");
  });
});
