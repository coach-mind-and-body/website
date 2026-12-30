import Stripe from "stripe";
import { ENV } from "./_core/env";
import { BELLY_RESET_PRICE_CENTS } from "@shared/programPricing";
import { BELLY_RESET_PRODUCT } from "@shared/bellyReset";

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

export async function createBellyResetCheckoutSession(opts: {
  email: string;
  firstName: string;
  bellyType?: string | null;
  referralCode?: string | null;
  origin: string;
  userId?: number | null;
  successUrl?: string;
  cancelUrl?: string;
}): Promise<{ id: string; url: string | null }> {
  const stripe = getBellyResetStripe();
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: opts.email,
    client_reference_id: opts.userId ? String(opts.userId) : undefined,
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
    metadata: {
      product: BELLY_RESET_PRODUCT,
      customer_email: opts.email,
      customer_name: opts.firstName,
      belly_type: opts.bellyType ?? "",
      referral_code: opts.referralCode ?? "",
      user_id: opts.userId ? String(opts.userId) : "",
      app_account: opts.userId ? "1" : "",
    },
    success_url: opts.successUrl ?? `${opts.origin}/belly-reset?paid=1&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: opts.cancelUrl ?? `${opts.origin}/belly-reset`,
  });
  return { id: session.id, url: session.url };
}
