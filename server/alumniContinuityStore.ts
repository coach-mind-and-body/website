import { eq } from "drizzle-orm";
import { alumniContinuityMemberships, users } from "../drizzle/schema";
import type { getDb } from "./db";
import type { ContinuityStatus } from "./alumniContinuity";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

export async function findUserIdByEmail(db: Db, email: string): Promise<number | null> {
  const normalized = email.toLowerCase().trim();
  if (!normalized) return null;
  const rows = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalized))
    .limit(1);
  return rows[0]?.id ?? null;
}

export async function upsertContinuityMembership(
  db: Db,
  input: {
    userId: number;
    email: string;
    status: ContinuityStatus;
    source: "stripe" | "manual";
    stripeCustomerId?: string | null;
    stripeSubscriptionId?: string | null;
    stripeCheckoutSessionId?: string | null;
    currentPeriodEnd?: Date | null;
    notes?: string | null;
  }
): Promise<void> {
  const email = input.email.toLowerCase().trim();
  const existing = await db
    .select({ id: alumniContinuityMemberships.id })
    .from(alumniContinuityMemberships)
    .where(eq(alumniContinuityMemberships.userId, input.userId))
    .limit(1);

  const values = {
    email,
    status: input.status,
    source: input.source,
    stripeCustomerId: input.stripeCustomerId ?? null,
    stripeSubscriptionId: input.stripeSubscriptionId ?? null,
    stripeCheckoutSessionId: input.stripeCheckoutSessionId ?? null,
    currentPeriodEnd: input.currentPeriodEnd ?? null,
    notes: input.notes ?? null,
  };

  if (existing[0]) {
    await db
      .update(alumniContinuityMemberships)
      .set(values)
      .where(eq(alumniContinuityMemberships.id, existing[0].id));
    return;
  }

  await db.insert(alumniContinuityMemberships).values({
    userId: input.userId,
    ...values,
  });
}

export async function setContinuityStatusBySubscription(
  db: Db,
  stripeSubscriptionId: string,
  status: ContinuityStatus,
  currentPeriodEnd?: Date | null
): Promise<boolean> {
  const rows = await db
    .select({ id: alumniContinuityMemberships.id })
    .from(alumniContinuityMemberships)
    .where(eq(alumniContinuityMemberships.stripeSubscriptionId, stripeSubscriptionId))
    .limit(1);
  if (!rows[0]) return false;
  await db
    .update(alumniContinuityMemberships)
    .set({
      status,
      ...(currentPeriodEnd !== undefined ? { currentPeriodEnd } : {}),
    })
    .where(eq(alumniContinuityMemberships.id, rows[0].id));
  return true;
}
