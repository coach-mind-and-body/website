import Stripe from "stripe";
import { ENV } from "./_core/env";
import { BELLY_RESET_PRICE_CENTS } from "@shared/programPricing";
import { BELLY_RESET_PRODUCT } from "@shared/bellyReset";

export function isBellyResetStripeConfigured(secret = ENV.stripeSecretKey): boolean {
  return Boolean(secret && secret.trim());
}

export function bellyResetCheckoutClosedMessage(): string {
  return "Challenge checkout is closed until Stripe is configured. Please try again later or book a free call.";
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
}): Promise<{ id: string; url: string | null }> {
  const stripe = getBellyResetStripe();
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: opts.email,
    line_items: [
      {
        price_data: {
          currency: "usd",
          unit_amount: BELLY_RESET_PRICE_CENTS,
          product_data: {
            name: "5-Day Belly Reset",
            description: "Paid 5-day challenge with LeeAnne Chapman and Sara Graham.",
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
    },
    success_url: `${opts.origin}/belly-reset?paid=1&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${opts.origin}/belly-reset`,
  });
  return { id: session.id, url: session.url };
}
