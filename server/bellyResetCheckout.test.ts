import { beforeEach, describe, expect, it, vi } from "vitest";

const createSession = vi.fn();

vi.mock("stripe", () => ({
  default: vi.fn().mockImplementation(() => ({
    checkout: {
      sessions: {
        create: (...args: unknown[]) => createSession(...args),
      },
    },
  })),
}));

vi.mock("./_core/env", () => ({
  ENV: { stripeSecretKey: "sk_test_belly_reset" },
}));

import {
  buildBellyResetCheckoutSessionParams,
  createBellyResetCheckoutSession,
} from "./bellyResetCheckout";

describe("Belly Reset Checkout Session", () => {
  beforeEach(() => {
    createSession.mockReset();
    createSession.mockResolvedValue({
      id: "cs_test_belly",
      url: "https://checkout.stripe.com/c/pay/cs_test_belly",
    });
  });

  it("passes belly_type, ref, utm, and logged-in customer_email", async () => {
    const params = buildBellyResetCheckoutSessionParams({
      customerEmail: "Mia@Example.com",
      userId: 42,
      bellyType: "belly-gut",
      referralCode: "abc123",
      utm: {
        utm_source: "meta",
        utm_medium: "paid",
        utm_campaign: "belly_reset",
      },
      origin: "https://mindandbodyresetcoach.com",
    });

    expect(params.customer_email).toBe("mia@example.com");
    expect(params.client_reference_id).toBe("abc123");
    expect(params.metadata).toMatchObject({
      product: "belly_reset",
      customer_email: "mia@example.com",
      user_id: "42",
      belly_type: "belly-gut",
      referral_code: "abc123",
      ref: "abc123",
      utm_source: "meta",
      utm_medium: "paid",
      utm_campaign: "belly_reset",
    });
    expect(params.custom_fields?.[0]).toMatchObject({
      key: "firstname",
      type: "text",
      optional: false,
      label: { type: "custom", custom: "First name" },
    });
    expect(params.billing_address_collection).toBe("auto");
    expect(params.consent_collection).toEqual({ promotions: "auto" });
    expect(params.after_expiration).toEqual({
      recovery: { enabled: true, allow_promotion_codes: false },
    });
    expect(params.line_items?.[0]).toMatchObject({
      quantity: 1,
      price_data: { currency: "usd", unit_amount: 999 },
    });

    await createBellyResetCheckoutSession({
      customerEmail: "Mia@Example.com",
      userId: 42,
      bellyType: "belly-gut",
      referralCode: "abc123",
      utm: { utm_source: "meta", utm_medium: "paid", utm_campaign: "belly_reset" },
      origin: "https://mindandbodyresetcoach.com",
    });
    expect(createSession).toHaveBeenCalledTimes(1);
    expect(createSession.mock.calls[0]?.[0]).toMatchObject({
      customer_email: "mia@example.com",
      metadata: {
        belly_type: "belly-gut",
        referral_code: "abc123",
        utm_source: "meta",
      },
    });

    const { readFileSync } = await import("node:fs");
    const router = readFileSync(new URL("./routers/bellyReset.ts", import.meta.url), "utf8");
    expect(router).toContain("customerEmail: loggedInEmail");
    expect(router).toContain("ctx.user?.email");
  });

  it("retries without abandoned-checkout recovery if Stripe rejects those params", async () => {
    createSession
      .mockRejectedValueOnce(new Error("after_expiration is not supported"))
      .mockResolvedValueOnce({
        id: "cs_test_retry",
        url: "https://checkout.stripe.com/c/pay/cs_test_retry",
      });

    const session = await createBellyResetCheckoutSession({
      origin: "https://mindandbodyresetcoach.com",
    });
    expect(session.id).toBe("cs_test_retry");
    expect(createSession).toHaveBeenCalledTimes(2);
    expect(createSession.mock.calls[1]?.[0].after_expiration).toBeUndefined();
    expect(createSession.mock.calls[1]?.[0].consent_collection).toBeUndefined();
  });
});
