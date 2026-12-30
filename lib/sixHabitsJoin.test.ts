import { describe, expect, it } from "vitest";
import { SIX_HABITS_JOIN_COPY, sixHabitsJoinVisibleText } from "@shared/sixHabitsJoin";
import { KICKSTART_CHALLENGE_PRICE_COPY } from "@shared/kickstartEligibility";

describe("6 Habits join view copy", () => {
  it("reuses weekly session titles, coaching inclusions, and FAQ points", () => {
    const text = sixHabitsJoinVisibleText();
    expect(text).toContain("6 Habits in 6 Weeks");
    expect(text).toContain("Lee Anne Chapman and Sara Graham");
    expect(text).not.toContain("The 6 habits (and the work underneath)");
    expect(text).not.toContain("Restore");
    expect(text).toContain("Week 1: Discovery & Reset Foundation");
    expect(text).toContain("Week 6: Integration & Your Life Forward");
    expect(text).toContain("6 private 50-minute coaching sessions with Lee Anne");
    expect(text).toContain("Is this a diet program?");
    expect(text.toLowerCase()).not.toContain("reclaim");
    expect(SIX_HABITS_JOIN_COPY.weeks).toHaveLength(6);
    expect(KICKSTART_CHALLENGE_PRICE_COPY).toBe("Challenge price, ends Jan 29");
  });
});
