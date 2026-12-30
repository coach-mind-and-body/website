import { describe, expect, it } from "vitest";
import { dueBellyResetSteps, rampDayIndex } from "@shared/bellyReset";
import { enrollPaidBellyReset } from "./bellyReset";

describe("ramp-up and remarketing stay quiet until their dates or admin enable", () => {
  it("does not send ramp-up emails before January 4, 2027", () => {
    expect(rampDayIndex("2026-12-29", "2027-01-04")).toBeNull();
  });

  it("refuses paid enrollment until payment is confirmed", async () => {
    await expect(
      enrollPaidBellyReset({
        sessionId: "cs_test",
        email: "mia@example.com",
        paymentConfirmed: false,
      })
    ).rejects.toThrow("Payment is not confirmed");
  });

  it("does not send challenge Day 1 before the paid start date", () => {
    expect(
      dueBellyResetSteps({
        today: "2026-12-29",
        startDate: "2027-01-18",
        signupDate: "2026-12-29",
        sentSteps: [0],
      })
    ).toEqual([]);
  });

  it("keeps 12 Days remarketing off by default", async () => {
    const { getBellyResetSettings } = await import("./bellyReset");
    const settings = await getBellyResetSettings(null);
    expect(settings.remarketingEnabled).toBe(false);
  });
});
