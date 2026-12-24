import crypto from "crypto";
import type Stripe from "stripe";
import { eq } from "drizzle-orm";
import { users } from "../drizzle/schema";
import type { getDb } from "./db";
import {
  CONTINUITY_PRODUCT,
  continuityStatusFromStripe,
} from "./alumniContinuity";
import {
  findUserIdByEmail,
  setContinuityStatusBySubscription,
  upsertContinuityMembership,
} from "./alumniContinuityStore";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

export function isContinuityCheckout(session: Stripe.Checkout.Session): boolean {
  return session.metadata?.product === CONTINUITY_PRODUCT;
}

async function ensurePortalUser(
  db: Db,
  input: { email: string; name: string; userIdHint?: string | null }
): Promise<number | null> {
  if (input.userIdHint) {
    const hinted = parseInt(input.userIdHint, 10);
    if (!Number.isNaN(hinted)) {
      const rows = await db.select({ id: users.id }).from(users).where(eq(users.id, hinted)).limit(1);
      if (rows[0]) return rows[0].id;
    }
  }

  const existing = await findUserIdByEmail(db, input.email);
  if (existing) return existing;

  const email = input.email.toLowerCase().trim();
  if (!email) return null;

  const passwordResetToken = crypto.randomBytes(32).toString("hex");
  const expiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const displayName = input.name && input.name !== "Unknown" ? input.name : email.split("@")[0];

  try {
    const [created] = await db
      .insert(users)
      .values({
        openId: `email:${email}`,
        name: displayName,
        email,
        loginMethod: "email",
        emailVerified: true,
        role: "user",
        passwordResetToken,
        passwordResetExpiry: expiry,
        lastSignedIn: new Date(),
      })
      .$returningId();
    return created?.id ?? null;
  } catch (err) {
    console.error("[Alumni Continuity] User create failed, re-lookup:", err);
    return findUserIdByEmail(db, email);
  }
}

function subscriptionIdOf(
  value: string | Stripe.Subscription | null | undefined
): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}

function customerIdOf(
  value: string | Stripe.Customer | Stripe.DeletedCustomer | null | undefined
): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}

function periodEndOf(subscription: Stripe.Subscription | null): Date | null {
  const unix = subscription?.items?.data?.[0]?.current_period_end
    ?? (subscription as { current_period_end?: number } | null)?.current_period_end;
  return typeof unix === "number" ? new Date(unix * 1000) : null;
}

export async function applyContinuityCheckoutCompleted(
  db: Db,
  session: Stripe.Checkout.Session,
  stripe?: Stripe | null
): Promise<void> {
  const email = (
    session.customer_details?.email ??
    session.customer_email ??
    session.metadata?.customer_email ??
    ""
  )
    .toLowerCase()
    .trim();
  const name =
    session.customer_details?.name ?? session.metadata?.customer_name ?? "Unknown";
  const userId = await ensurePortalUser(db, {
    email,
    name,
    userIdHint: session.metadata?.user_id,
  });
  if (!userId) {
    console.error(`[Alumni Continuity] Paid checkout but no user for ${email || session.id}`);
    return;
  }

  const subscriptionId = subscriptionIdOf(session.subscription);
  let status = continuityStatusFromStripe("active");
  let periodEnd: Date | null = null;
  if (stripe && subscriptionId) {
    try {
      const subscription = await stripe.subscriptions.retrieve(subscriptionId);
      status = continuityStatusFromStripe(subscription.status);
      periodEnd = periodEndOf(subscription);
    } catch (err) {
      console.error("[Alumni Continuity] Could not retrieve subscription:", err);
    }
  }

  await upsertContinuityMembership(db, {
    userId,
    email: email || `user-${userId}@mindandbodyresetcoach.com`,
    status,
    source: "stripe",
    stripeCustomerId: customerIdOf(session.customer),
    stripeSubscriptionId: subscriptionId,
    stripeCheckoutSessionId: session.id,
    currentPeriodEnd: periodEnd,
  });
}

export async function applyContinuitySubscriptionChange(
  db: Db,
  subscription: Stripe.Subscription
): Promise<void> {
  const status = continuityStatusFromStripe(subscription.status);
  const updated = await setContinuityStatusBySubscription(
    db,
    subscription.id,
    status,
    periodEndOf(subscription)
  );
  if (updated) return;
  if (subscription.metadata?.product !== CONTINUITY_PRODUCT) return;

  const email = (subscription.metadata?.customer_email ?? "").toLowerCase().trim();
  const userIdHint = subscription.metadata?.user_id;
  let userId: number | null = null;
  if (userIdHint) {
    const hinted = parseInt(userIdHint, 10);
    if (!Number.isNaN(hinted)) userId = hinted;
  }
  if (!userId && email) userId = await findUserIdByEmail(db, email);
  if (!userId) return;

  await upsertContinuityMembership(db, {
    userId,
    email: email || `user-${userId}@mindandbodyresetcoach.com`,
    status,
    source: "stripe",
    stripeCustomerId: customerIdOf(subscription.customer),
    stripeSubscriptionId: subscription.id,
    currentPeriodEnd: periodEndOf(subscription),
  });
}
