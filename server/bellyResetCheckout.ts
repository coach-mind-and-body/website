import Stripe from "stripe";
import { ENV } from "./_core/env";
import { BELLY_RESET_PRICE_CENTS } from "@shared/programPricing";
import {
  BELLY_RESET_FIRST_NAME_FIELD,
  BELLY_RESET_PRODUCT,
  parseBellyResetUtm,
  type BellyResetUtmParams,
} from "@shared/bellyReset";

export function isBellyResetStripeConfigured(secret = ENV.stripeSecretKey): boolean {
  return Boolean(secret && secret.trim());
}

export function bellyResetCheckoutClosedMessage(): string {
  return "Checkout is taking a short pause. Please try again in a little while, or book a free call and we'll help you from there.";
}

export function getBellyResetStripe(): Stripe {
  if (!isBellyResetStripeConfigured()) {
    throw new Error(bellyResetCheckoutClosedMessage());
  }
  return new Stripe(ENV.stripeSecretKey, { apiVersion: "2026-02-25.clover" });
}

export type BellyResetCheckoutSessionInput = {
  customerEmail?: string | null;
  userId?: number | null;
  bellyType?: string | null;
  referralCode?: string | null;
  utm?: BellyResetUtmParams | null;
  origin: string;
  successUrl?: string;
  cancelUrl?: string;
};

export function buildBellyResetCheckoutMetadata(opts: BellyResetCheckoutSessionInput): Record<string, string> {
  const metadata: Record<string, string> = {
    product: BELLY_RESET_PRODUCT,
    belly_type: opts.bellyType?.trim() ?? "",
    referral_code: opts.referralCode?.trim() ?? "",
    ref: opts.referralCode?.trim() ?? "",
  };
  const utm = parseBellyResetUtm(opts.utm ?? undefined);
  for (const [key, value] of Object.entries(utm)) {
    if (value) metadata[key] = value;
  }
  const email = opts.customerEmail?.trim().toLowerCase();
  if (email) metadata.customer_email = email;
  if (opts.userId) {
    metadata.user_id = String(opts.userId);
    metadata.app_account = "1";
  }
  return metadata;
}

export function buildBellyResetCheckoutSessionParams(
  opts: BellyResetCheckoutSessionInput
): Stripe.Checkout.SessionCreateParams {
  const customerEmail = opts.customerEmail?.trim().toLowerCase() || undefined;
  const referralCode = opts.referralCode?.trim() || undefined;
  return {
    mode: "payment",
    customer_email: customerEmail,
    client_reference_id: referralCode || (opts.userId ? String(opts.userId) : undefined),
    billing_address_collection: "auto",
    custom_fields: [
      {
        key: BELLY_RESET_FIRST_NAME_FIELD,
        label: { type: "custom", custom: "First name" },
        type: "text",
        optional: false,
        text: { maximum_length: 80 },
      },
    ],
    line_items: [
      {
        price_data: {
          currency: "usd",
          unit_amount: BELLY_RESET_PRICE_CENTS,
          product_data: {
            name: "5-Day Belly Reset",
            description: "Paid 5-day challenge with Lee Anne Chapman and Sara Graham.",
          },
        },
        quantity: 1,
      },
    ],
    metadata: buildBellyResetCheckoutMetadata(opts),
    success_url: opts.successUrl ?? `${opts.origin}/belly-reset?paid=1&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: opts.cancelUrl ?? `${opts.origin}/belly-reset`,
    consent_collection: { promotions: "auto" },
    after_expiration: {
      recovery: {
        enabled: true,
        allow_promotion_codes: false,
      },
    },
  };
}

function withoutAbandonedCheckoutRecovery(
  params: Stripe.Checkout.SessionCreateParams
): Stripe.Checkout.SessionCreateParams {
  const { after_expiration: _recovery, consent_collection: _consent, ...rest } = params;
  return rest;
}

export async function createBellyResetCheckoutSession(
  opts: BellyResetCheckoutSessionInput
): Promise<{ id: string; url: string | null }> {
  const stripe = getBellyResetStripe();
  const params = buildBellyResetCheckoutSessionParams(opts);
  try {
    const session = await stripe.checkout.sessions.create(params);
    return { id: session.id, url: session.url };
  } catch (err) {
    console.warn("[Belly Reset] checkout create failed with recovery params; retrying without them");
    const session = await stripe.checkout.sessions.create(withoutAbandonedCheckoutRecovery(params));
    if (!session.id) throw err;
    return { id: session.id, url: session.url };
  }
}
