import { describe, expect, it } from "vitest";
import {
  continuityBillingClosedMessage,
  continuityGrantsAppAccess,
  continuityStatusFromStripe,
  isContinuityBillingConfigured,
  isDay42AutomationEnabled,
} from "./alumniContinuity";
import { canPlayMemberWorkouts } from "./workoutVideoAccess";

describe("$29/mo Alumni Continuity entitlement", () => {
  it("grants app access only while the membership is active", () => {
    expect(continuityGrantsAppAccess("active")).toBe(true);
    expect(continuityGrantsAppAccess("paused")).toBe(false);
    expect(continuityGrantsAppAccess("cancelled")).toBe(false);
    expect(continuityGrantsAppAccess(null)).toBe(false);
  });

  it("lets an active continuity member pass the workout membership check", () => {
    expect(
      canPlayMemberWorkouts({
        user: { id: 12, role: "user" },
        enrollmentStatuses: [],
        continuityStatuses: ["active"],
      })
    ).toBe(true);
  });

  it("does not treat paused continuity as workout access", () => {
    expect(
      canPlayMemberWorkouts({
        user: { id: 12, role: "user" },
        enrollmentStatuses: ["pending"],
        continuityStatuses: ["paused"],
      })
    ).toBe(false);
  });

  it("fails closed when the Stripe price ID is missing", () => {
    expect(
      isContinuityBillingConfigured({
        stripeSecretKey: "sk_test_123",
        stripeContinuityPriceId: "",
      })
    ).toBe(false);
    expect(
      continuityBillingClosedMessage({
        stripeSecretKey: "sk_test_123",
        stripeContinuityPriceId: "",
      })
    ).toContain("STRIPE_CONTINUITY_PRICE_ID");
  });

  it("opens checkout only when secret and price ID are both set", () => {
    expect(
      isContinuityBillingConfigured({
        stripeSecretKey: "sk_test_123",
        stripeContinuityPriceId: "price_continuity_29",
      })
    ).toBe(true);
  });

  it("maps Stripe subscription states onto active, paused, and cancelled", () => {
    expect(continuityStatusFromStripe("active")).toBe("active");
    expect(continuityStatusFromStripe("trialing")).toBe("active");
    expect(continuityStatusFromStripe("past_due")).toBe("paused");
    expect(continuityStatusFromStripe("canceled")).toBe("cancelled");
  });

  it("keeps Day-42 automation off unless the setting is explicitly on", () => {
    expect(isDay42AutomationEnabled(null)).toBe(false);
    expect(isDay42AutomationEnabled("")).toBe(false);
    expect(isDay42AutomationEnabled("0")).toBe(false);
    expect(isDay42AutomationEnabled("1")).toBe(true);
  });
});
