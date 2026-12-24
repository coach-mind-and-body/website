import { describe, expect, it } from "vitest";
import {
  BELLY_QUIZ_DAY_OFFSETS,
  BELLY_QUIZ_EMAILS,
  getBellyQuizDay0Email,
  getBellyQuizDay7Email,
} from "./bellyQuizSequence";

describe("bellyQuizSequence", () => {
  it("schedules the 5-email /book bridge on days 0, 1, 3, 5, and 7", () => {
    expect(BELLY_QUIZ_DAY_OFFSETS).toEqual([0, 1, 3, 5, 7]);
    expect(BELLY_QUIZ_EMAILS).toHaveLength(5);
  });

  it("puts the Belly Type, report link, and Sara Graham in the Day 0 email", () => {
    const email = getBellyQuizDay0Email("Ava", {
      bellyType: "belly-hormone",
      resultToken: "tok_1234567890abcd",
    });
    expect(email.subject).toContain("Hormone Shift Belly");
    expect(email.html).toContain("Hormone Shift Belly");
    expect(email.html).toContain("/belly-quiz/report?token=tok_1234567890abcd");
    expect(email.html).toContain("Sara Graham");
    expect(email.html).not.toContain("Sara Chapman");
    expect(email.html).toContain("/book");
  });

  it("bridges Day 7 to /book and the 6-week program", () => {
    const email = getBellyQuizDay7Email("Ava", { bellyType: "belly-perfectstorm" });
    expect(email.html).toContain("/book");
    expect(email.html).toContain("RECLAIM");
    expect(email.html).toContain("Sara Graham");
    expect(email.html).not.toContain("Sara Chapman");
  });
});
