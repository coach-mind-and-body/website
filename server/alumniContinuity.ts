import { ENV } from "./_core/env";

export const CONTINUITY_PRICE_USD = 29;
export const CONTINUITY_PRODUCT = "alumni_continuity";
export const DAY42_ENABLED_KEY = "day42_review_enabled";
export const DAY42_ENABLED_AT_KEY = "day42_review_enabled_at";

export type ContinuityStatus = "active" | "paused" | "cancelled";

export type ContinuityBillingEnv = {
  stripeSecretKey: string;
  stripeContinuityPriceId: string;
};

/** Only an active continuity subscription opens app/workout membership. */
export function continuityGrantsAppAccess(
  status: ContinuityStatus | string | null | undefined
): boolean {
  return status === "active";
}

export function readContinuityBillingEnv(
  source: ContinuityBillingEnv = ENV
): ContinuityBillingEnv {
  return {
    stripeSecretKey: source.stripeSecretKey.trim(),
    stripeContinuityPriceId: source.stripeContinuityPriceId.trim(),
  };
}

/** Fail closed until both Stripe secret and the $29/mo Price ID exist. */
export function isContinuityBillingConfigured(
  source: ContinuityBillingEnv = ENV
): boolean {
  const env = readContinuityBillingEnv(source);
  return Boolean(env.stripeSecretKey && env.stripeContinuityPriceId);
}

export function continuityBillingClosedMessage(
  source: ContinuityBillingEnv = ENV
): string {
  const env = readContinuityBillingEnv(source);
  if (!env.stripeSecretKey) {
    return "Alumni Continuity checkout is closed until Stripe is configured.";
  }
  if (!env.stripeContinuityPriceId) {
    return "Alumni Continuity checkout is closed until STRIPE_CONTINUITY_PRICE_ID is set.";
  }
  return "Alumni Continuity checkout is ready.";
}

/** Map Stripe subscription.status onto our three admin statuses. */
export function continuityStatusFromStripe(
  stripeStatus: string | null | undefined
): ContinuityStatus {
  const status = (stripeStatus ?? "").toLowerCase();
  if (status === "active" || status === "trialing") return "active";
  if (
    status === "past_due" ||
    status === "unpaid" ||
    status === "paused" ||
    status === "incomplete"
  ) {
    return "paused";
  }
  return "cancelled";
}

export function isDay42AutomationEnabled(value: string | null | undefined): boolean {
  const normalized = (value ?? "").trim().toLowerCase();
  return normalized === "1" || normalized === "true" || normalized === "on";
}
