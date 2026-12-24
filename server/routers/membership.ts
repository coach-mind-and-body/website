import Stripe from "stripe";
import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { ENV } from "../_core/env";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import {
  alumniContinuityMemberships,
  day42ReviewSends,
  enrollments,
  siteSettings,
  users,
} from "../../drizzle/schema";
import {
  CONTINUITY_PRICE_USD,
  CONTINUITY_PRODUCT,
  DAY42_ENABLED_AT_KEY,
  DAY42_ENABLED_KEY,
  continuityBillingClosedMessage,
  continuityGrantsAppAccess,
  isContinuityBillingConfigured,
  isDay42AutomationEnabled,
  type ContinuityStatus,
} from "../alumniContinuity";
import { findUserIdByEmail, upsertContinuityMembership } from "../alumniContinuityStore";
import {
  buildDay42ReviewEmail,
  day42DueAt,
  isDay42Eligible,
  parseEnabledAt,
} from "../day42Review";
import { sendTransactionalEmail } from "../notifications";

function getStripe() {
  return new Stripe(ENV.stripeSecretKey, { apiVersion: "2026-02-25.clover" });
}

async function readSetting(db: NonNullable<Awaited<ReturnType<typeof getDb>>>, key: string) {
  const rows = await db.select().from(siteSettings).where(eq(siteSettings.key, key)).limit(1);
  return rows[0]?.value ?? null;
}

async function writeSetting(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  key: string,
  value: string
) {
  const existing = await db.select().from(siteSettings).where(eq(siteSettings.key, key)).limit(1);
  if (existing.length > 0) {
    await db.update(siteSettings).set({ value }).where(eq(siteSettings.key, key));
  } else {
    await db.insert(siteSettings).values({ key, value });
  }
}

export const membershipRouter = router({
  billingStatus: publicProcedure.query(() => ({
    configured: isContinuityBillingConfigured(),
    priceUsd: CONTINUITY_PRICE_USD,
    message: continuityBillingClosedMessage(),
  })),

  me: publicProcedure.query(async ({ ctx }) => {
    if (!ctx.user) {
      return { signedIn: false, status: null as ContinuityStatus | null, entitled: false };
    }
    const db = await getDb();
    if (!db) {
      return { signedIn: true, status: null as ContinuityStatus | null, entitled: ctx.user.role === "admin" };
    }
    const rows = await db
      .select()
      .from(alumniContinuityMemberships)
      .where(eq(alumniContinuityMemberships.userId, ctx.user.id))
      .limit(1);
    const status = (rows[0]?.status ?? null) as ContinuityStatus | null;
    return {
      signedIn: true,
      status,
      entitled: ctx.user.role === "admin" || continuityGrantsAppAccess(status),
      email: ctx.user.email ?? null,
    };
  }),

  createCheckout: publicProcedure.mutation(async ({ ctx }) => {
    if (!isContinuityBillingConfigured()) {
      throw new TRPCError({
        code: "PRECONDITION_FAILED",
        message: continuityBillingClosedMessage(),
      });
    }

    const stripe = getStripe();
    const origin = (ctx.req.headers.get("origin") as string) || "https://mindandbodyresetcoach.com";
    const loggedInUser = ctx.user ?? null;
    const metadata: Record<string, string> = { product: CONTINUITY_PRODUCT };
    if (loggedInUser) {
      metadata.user_id = loggedInUser.id.toString();
      metadata.customer_email = loggedInUser.email ?? "";
      metadata.customer_name = loggedInUser.name ?? "";
    }

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      allow_promotion_codes: true,
      customer_email: loggedInUser?.email ?? undefined,
      client_reference_id: loggedInUser ? loggedInUser.id.toString() : undefined,
      line_items: [{ price: ENV.stripeContinuityPriceId.trim(), quantity: 1 }],
      metadata,
      subscription_data: { metadata },
      success_url: `${origin}/membership?success=1&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/membership`,
    });

    return { url: session.url };
  }),

  adminList: adminProcedure.query(async () => {
    const db = await getDb();
    if (!db) return [];
    const rows = await db
      .select({
        id: alumniContinuityMemberships.id,
        userId: alumniContinuityMemberships.userId,
        email: alumniContinuityMemberships.email,
        status: alumniContinuityMemberships.status,
        source: alumniContinuityMemberships.source,
        stripeSubscriptionId: alumniContinuityMemberships.stripeSubscriptionId,
        currentPeriodEnd: alumniContinuityMemberships.currentPeriodEnd,
        notes: alumniContinuityMemberships.notes,
        createdAt: alumniContinuityMemberships.createdAt,
        updatedAt: alumniContinuityMemberships.updatedAt,
        name: users.name,
      })
      .from(alumniContinuityMemberships)
      .leftJoin(users, eq(users.id, alumniContinuityMemberships.userId))
      .orderBy(desc(alumniContinuityMemberships.updatedAt));
    return rows;
  }),

  adminGrant: adminProcedure
    .input(
      z.object({
        email: z.string().email(),
        name: z.string().max(255).optional(),
        notes: z.string().max(500).optional(),
      })
    )
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      const email = input.email.toLowerCase().trim();
      let userId = await findUserIdByEmail(db, email);
      if (!userId) {
        const [created] = await db
          .insert(users)
          .values({
            openId: `email:${email}`,
            name: input.name?.trim() || email.split("@")[0],
            email,
            loginMethod: "email",
            emailVerified: true,
            role: "user",
            lastSignedIn: new Date(),
          })
          .$returningId();
        userId = created?.id ?? null;
      }
      if (!userId) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Could not find or create that account." });
      }
      await upsertContinuityMembership(db, {
        userId,
        email,
        status: "active",
        source: "manual",
        notes: input.notes?.trim() || "Comped / testing grant",
      });
      return { success: true, userId };
    }),

  adminSetStatus: adminProcedure
    .input(
      z.object({
        membershipId: z.number(),
        status: z.enum(["active", "paused", "cancelled"]),
      })
    )
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      await db
        .update(alumniContinuityMemberships)
        .set({ status: input.status })
        .where(eq(alumniContinuityMemberships.id, input.membershipId));
      return { success: true };
    }),

  adminDay42Status: adminProcedure.query(async () => {
    const db = await getDb();
    if (!db) {
      return { enabled: false, enabledAt: null as string | null, sentCount: 0 };
    }
    const enabled = isDay42AutomationEnabled(await readSetting(db, DAY42_ENABLED_KEY));
    const enabledAt = await readSetting(db, DAY42_ENABLED_AT_KEY);
    const sends = await db.select({ id: day42ReviewSends.id }).from(day42ReviewSends);
    return { enabled, enabledAt, sentCount: sends.length };
  }),

  adminSetDay42Enabled: adminProcedure
    .input(z.object({ enabled: z.boolean() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      await writeSetting(db, DAY42_ENABLED_KEY, input.enabled ? "1" : "0");
      if (input.enabled) {
        const existing = await readSetting(db, DAY42_ENABLED_AT_KEY);
        if (!existing) {
          await writeSetting(db, DAY42_ENABLED_AT_KEY, new Date().toISOString());
        }
      }
      return { success: true, enabled: input.enabled };
    }),

  adminPreviewDay42: adminProcedure
    .input(z.object({ firstName: z.string().max(80).optional() }).optional())
    .query(({ input }) => buildDay42ReviewEmail(input?.firstName || "friend")),

  adminSendDay42Test: adminProcedure
    .input(z.object({ to: z.string().email(), firstName: z.string().max(80).optional() }))
    .mutation(async ({ input }) => {
      const email = buildDay42ReviewEmail(input.firstName || "friend");
      const sent = await sendTransactionalEmail({
        to: input.to,
        toName: input.firstName || "friend",
        subject: `[Test] ${email.subject}`,
        htmlBody: email.html,
        textBody: email.text,
      });
      if (!sent) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "Could not send the test email. Check Resend configuration.",
        });
      }
      return { success: true };
    }),

  adminDay42Eligible: adminProcedure.query(async () => {
    const db = await getDb();
    if (!db) return [];
    const enabled = isDay42AutomationEnabled(await readSetting(db, DAY42_ENABLED_KEY));
    const enabledAt = parseEnabledAt(await readSetting(db, DAY42_ENABLED_AT_KEY));
    const reclaim = await db
      .select({
        enrollmentId: enrollments.id,
        userId: enrollments.userId,
        status: enrollments.status,
        enrolledAt: enrollments.enrolledAt,
        completedAt: enrollments.completedAt,
        email: users.email,
        name: users.name,
      })
      .from(enrollments)
      .innerJoin(users, eq(users.id, enrollments.userId))
      .where(eq(enrollments.program, "reclaim"));
    const sends = await db.select({ enrollmentId: day42ReviewSends.enrollmentId }).from(day42ReviewSends);
    const sent = new Set(sends.map((row) => row.enrollmentId));
    const now = new Date();
    return reclaim
      .map((row) => ({
        ...row,
        dueAt: day42DueAt(row),
        alreadySent: sent.has(row.enrollmentId),
        eligible: isDay42Eligible({
          program: "reclaim",
          status: row.status,
          enrolledAt: row.enrolledAt,
          completedAt: row.completedAt,
          enabled,
          enabledAt,
          alreadySent: sent.has(row.enrollmentId),
          now,
        }),
      }))
      .filter((row) => row.eligible || row.alreadySent)
      .slice(0, 50);
  }),
});
