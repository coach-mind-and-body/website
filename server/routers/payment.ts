import Stripe from "stripe";
import { z } from "zod";
import { and, eq, desc } from "drizzle-orm";
import { ENV } from "../_core/env";
import { publicProcedure, protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { deposits, enrollments, coachingSessions, users } from "../../drizzle/schema";
import { TRPCError } from "@trpc/server";
import { enrollUserInSequence } from "../sequences";
import { metaTrackingInputSchema } from "@shared/metaTracking";
import { extractMetaParamsFromRequest, metaParamsToStripeMetadata } from "../metaParamBuilder";
import { reclaimQuote } from "@shared/programPricing";
import { getBellyResetEnrollmentStatus, isKickstartOfferEnded } from "../bellyReset";
import { isKickstartEligible } from "../kickstartEligibility";

async function getKickstartUsed(email: string | null | undefined) {
  const status = await getBellyResetEnrollmentStatus(email);
  return status.kickstartUsed === true;
}

function getStripe() {
  return new Stripe(ENV.stripeSecretKey, { apiVersion: "2026-02-25.clover" });
}

function adminOnly(role: string | undefined) {
  if (role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admins only" });
}

function planConfig(kickstart: boolean, plan: "full" | "deposit") {
  const quote = reclaimQuote(kickstart);
  if (plan === "deposit") {
    return {
      amount: quote.depositCents,
      label: "6 Habits in 6 Weeks — Non-Refundable Deposit",
      desc: `Non-refundable deposit to secure your spot. Balance of $${quote.balancePrice} due before Session 1.`,
    };
  }
  return {
    amount: quote.fullCents,
    label: kickstart
      ? "New Year's Kickstart — 6 Habits in 6 Weeks"
      : "6 Habits in 6 Weeks — Full Payment",
    desc: "Full enrollment in the 6-Week Mind & Body Reset Coaches program. Includes 6 private 50-minute coaching sessions with Lee Anne.",
  };
}

const RECLAIM_SESSION_LABELS = [
  "Discovery & Reset Foundation",
  "Food Noise & Mindset Mapping",
  "Hormones, Hunger & Habits",
  "Movement & Energy Reset",
  "Emotional Eating & Identity",
  "Integration & Your Life Forward",
];

export const paymentRouter = router({
  /**
   * Creates a Stripe Checkout Session for program enrollment.
   * Supports full list price ($1,200), Kickstart ($597 for paid Belly Reset participants), and $200 deposit.
   * Works for both logged-in users (captures user_id) and anonymous visitors.
   */
  quote: publicProcedure
    .input(z.object({ email: z.string().email().optional(), kickstart: z.string().max(80).optional() }).optional())
    .query(async ({ input, ctx }) => {
      const email = (ctx.user?.email || input?.email || "").toLowerCase().trim();
      const offer = await isKickstartEligible(
        { id: ctx.user?.id, email },
        { token: input?.kickstart }
      );
      return {
        ...reclaimQuote(offer.eligible),
        kickstartExpired: !!input?.kickstart && offer.offerEnded,
      };
    }),

  createDepositCheckout: publicProcedure
    .input(
      z
        .object({
          plan: z.enum(["full", "deposit"]).default("full"),
          /** Where Stripe sends buyers who cancel (same-origin path only). */
          cancelPath: z
            .string()
            .regex(/^\/[a-zA-Z0-9/_-]*$/)
            .max(120)
            .optional(),
          email: z.string().email().optional(),
          kickstart: z.string().max(80).optional(),
        })
        .merge(metaTrackingInputSchema)
    )
    .mutation(async ({ input, ctx }) => {
      const stripe = getStripe();
      const origin = (ctx.req.headers.get("origin") as string) || "https://localhost:3000";
      const loggedInUser = ctx.user ?? null;
      const eligibilityEmail = (loggedInUser?.email || input.email || "").toLowerCase().trim();
      const offer = await isKickstartEligible(
        { id: loggedInUser?.id, email: eligibilityEmail },
        { token: input.kickstart }
      );
      if (input.kickstart && !offer.eligible) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message:
            offer.tokenReason === "expired" || offer.offerEnded
              ? "This $597 Kickstart offer has ended."
              : offer.tokenReason === "used"
                ? "This Kickstart link has already been used."
                : "This Kickstart link is only for the person it was sent to.",
        });
      }
      if (input.kickstart && (await isKickstartOfferEnded())) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "This $597 Kickstart offer has ended.",
        });
      }
      const kickstart = offer.eligible;
      const planCfg = planConfig(kickstart, input.plan);
      const cancelPath = input.cancelPath || "/enroll";

      const tracking = extractMetaParamsFromRequest(ctx.req, { fbc: input.fbc, fbp: input.fbp });
      const metadata: Record<string, string> = {
        plan: input.plan,
        kickstart: kickstart ? "1" : "0",
        kickstart_token: kickstart ? offer.token ?? input.kickstart ?? "" : "",
        ...metaParamsToStripeMetadata(tracking, input.eventId),
      };
      if (loggedInUser) {
        metadata.user_id = loggedInUser.id.toString();
        metadata.customer_email = loggedInUser.email ?? "";
        metadata.customer_name = loggedInUser.name ?? "";
      }

      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        // Omit payment_method_types so Stripe dynamic methods can show Apple Pay, Google Pay, Link, etc.
        allow_promotion_codes: true,
        phone_number_collection: { enabled: true },
        customer_email: loggedInUser?.email ?? input.email ?? undefined,
        client_reference_id: loggedInUser ? loggedInUser.id.toString() : undefined,
        line_items: [
          {
            price_data: {
              currency: "usd",
              unit_amount: planCfg.amount,
              product_data: {
                name: planCfg.label,
                description: planCfg.desc,
              },
            },
            quantity: 1,
          },
        ],
        metadata,
        success_url: `${origin}/enroll?success=1&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}${cancelPath}`,
      });

      // Persist the pending deposit record
      const db = await getDb();
      if (db && session.id) {
        await db.insert(deposits).values({
          stripeSessionId: session.id,
          clientName: loggedInUser?.name ?? "Pending",
          clientEmail: loggedInUser?.email ?? "pending@pending.com",
          status: "pending",
        });
      }

      return { url: session.url };
    }),

  /**
   * Admin: list all deposits/payments with optional status filter
   */
  adminList: protectedProcedure
    .input(z.object({ status: z.enum(["pending", "paid", "failed"]).optional() }).optional())
    .query(async ({ ctx, input }) => {
      adminOnly(ctx.user?.role);
      const db = await getDb();
      if (!db) return [];

      const conditions = input?.status ? eq(deposits.status, input.status) : undefined;
      const rows = await db
        .select()
        .from(deposits)
        .where(conditions)
        .orderBy(desc(deposits.createdAt));

      return rows;
    }),

  /**
   * Admin: get payment stats (totals, counts)
   */
  adminStats: protectedProcedure.query(async ({ ctx }) => {
    adminOnly(ctx.user?.role);
    const db = await getDb();
    if (!db) return { totalPaid: 0, totalPending: 0, totalFailed: 0, paidCount: 0, pendingCount: 0 };

    const allDeposits = await db.select().from(deposits);

    const paid = allDeposits.filter(d => d.status === "paid");
    const pending = allDeposits.filter(d => d.status === "pending");
    const failed = allDeposits.filter(d => d.status === "failed");

    // Also check enrollments for payment type info
    const allEnrollments = await db.select().from(enrollments);
    
    // Calculate revenue: each paid deposit could be $200 (deposit) or full list/Kickstart
    // We look at enrollment payment type to determine amounts
    let totalRevenue = 0;
    for (const dep of paid) {
      // Try to match with enrollment via stripePaymentIntentId
      const matchingEnrollment = allEnrollments.find(
        e => e.stripePaymentIntentId === dep.stripePaymentIntentId
      );
      if (matchingEnrollment) {
        totalRevenue += matchingEnrollment.paymentType === "full" ? 1200 : 200;
        if (matchingEnrollment.balancePaid) totalRevenue += 1000; // list balance; Kickstart balances are stored on the Stripe session
      } else {
        // Default to deposit amount if no enrollment match
        totalRevenue += 200;
      }
    }

    return {
      totalRevenue,
      paidCount: paid.length,
      pendingCount: pending.length,
      failedCount: failed.length,
      totalTransactions: allDeposits.length,
    };
  }),

  /**
   * Client: pay remaining balance ($397) for deposit-plan enrollments
   */
  payBalance: protectedProcedure.input(metaTrackingInputSchema).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

    const enrollmentRows = await db
      .select()
      .from(enrollments)
      .where(and(eq(enrollments.userId, ctx.user!.id), eq(enrollments.program, "reclaim")))
      .limit(1);

    const enrollment = enrollmentRows[0];
    if (!enrollment) throw new TRPCError({ code: "NOT_FOUND", message: "No enrollment found" });
    if (enrollment.paymentType !== "deposit") throw new TRPCError({ code: "BAD_REQUEST", message: "Full payment already made" });
    if (enrollment.balancePaid) throw new TRPCError({ code: "BAD_REQUEST", message: "Balance already paid" });

    const stripe = getStripe();
    const origin = (ctx.req.headers.get("origin") as string) || "https://localhost:3000";
    const tracking = extractMetaParamsFromRequest(ctx.req, { fbc: input.fbc, fbp: input.fbp });

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      // Omit payment_method_types so Stripe dynamic methods can show Apple Pay, Google Pay, Link, etc.
      phone_number_collection: { enabled: true },
      customer_email: ctx.user!.email ?? undefined,
      line_items: [{
        price_data: {
          currency: "usd",
          unit_amount: (await getKickstartUsed(ctx.user!.email))
            ? reclaimQuote(true).balanceCents
            : reclaimQuote(false).balanceCents,
          product_data: {
            name: "6 Habits in 6 Weeks — Balance Payment",
            description: "Remaining balance for your 6-Week Mind & Body Reset Coaches program.",
          },
        },
        quantity: 1,
      }],
      metadata: {
        plan: "balance",
        user_id: ctx.user!.id.toString(),
        enrollment_id: enrollment.id.toString(),
        customer_email: ctx.user!.email ?? "",
        customer_name: ctx.user!.name ?? "",
        ...metaParamsToStripeMetadata(tracking, input.eventId),
      },
      client_reference_id: ctx.user!.id.toString(),
      success_url: `${origin}/portal?balance_paid=1`,
      cancel_url: `${origin}/portal`,
    });

    return { url: session.url };
  }),

  /**
   * Client: get my payment history (deposits linked to my enrollment)
   */
  myPayments: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) return { enrollment: null, deposits: [] };

    // Get user's enrollment
    const enrollmentRows = await db
      .select()
      .from(enrollments)
      .where(and(eq(enrollments.userId, ctx.user!.id), eq(enrollments.program, "reclaim")))
      .limit(1);

    const enrollment = enrollmentRows[0] ?? null;
    if (!enrollment) return { enrollment: null, deposits: [] };

    // Get deposits matching this enrollment's payment intent
    let userDeposits: typeof deposits.$inferSelect[] = [];
    if (enrollment.stripePaymentIntentId) {
      userDeposits = await db
        .select()
        .from(deposits)
        .where(eq(deposits.stripePaymentIntentId, enrollment.stripePaymentIntentId))
        .orderBy(desc(deposits.createdAt));
    }

    // Calculate payment summary
    const kickstart = await getKickstartUsed(ctx.user!.email);
    const quote = reclaimQuote(kickstart);
    const programCost = quote.fullPrice;
    const depositAmount = enrollment.paymentType === "deposit" ? quote.depositPrice : quote.fullPrice;
    const depositPaid = enrollment.depositPaid;
    const balancePaid = enrollment.balancePaid;
    const amountPaid = depositPaid ? (balancePaid ? programCost : depositAmount) : 0;
    const balanceRemaining = programCost - amountPaid;

    return {
      enrollment: {
        id: enrollment.id,
        paymentType: enrollment.paymentType,
        depositPaid: enrollment.depositPaid,
        balancePaid: enrollment.balancePaid,
        status: enrollment.status,
        enrolledAt: enrollment.enrolledAt,
      },
      deposits: userDeposits,
      summary: {
        programCost,
        amountPaid,
        balanceRemaining,
        isFullyPaid: balanceRemaining <= 0,
      },
    };
  }),

  /**
   * Called after user signs up — links any existing paid deposit to their new account
   * and creates enrollment + sessions if not already created.
   */
  linkDepositToAccount: protectedProcedure.mutation(async ({ ctx }) => {
    const db = await getDb();
    if (!db) return { linked: false };

    const userEmail = ctx.user!.email;
    if (!userEmail) return { linked: false };

    // Check if enrollment already exists
    const existingEnrollment = await db
      .select({ id: enrollments.id })
      .from(enrollments)
      .where(and(eq(enrollments.userId, ctx.user!.id), eq(enrollments.program, "reclaim")))
      .limit(1);

    if (existingEnrollment[0]) return { linked: true, alreadyExists: true };

    // Look for a paid deposit with this email
    const paidDeposit = await db
      .select()
      .from(deposits)
      .where(eq(deposits.clientEmail, userEmail.toLowerCase().trim()))
      .limit(1);

    if (!paidDeposit[0] || paidDeposit[0].status !== "paid") return { linked: false };

    const dep = paidDeposit[0];

    // Create enrollment
    const [newEnrollment] = await db
      .insert(enrollments)
      .values({
        userId: ctx.user!.id,
        program: "reclaim",
        stripePaymentIntentId: dep.stripePaymentIntentId ?? null,
        paymentType: "deposit",
        depositPaid: true,
        balancePaid: false,
        status: "active",
      })
      .$returningId();

    if (newEnrollment) {
      // Create 6 coaching sessions
      const sessionValues = RECLAIM_SESSION_LABELS.map((_, idx) => ({
        enrollmentId: newEnrollment.id,
        userId: ctx.user!.id,
        sessionNumber: idx + 1,
        status: "not_scheduled" as const,
      }));
      await db.insert(coachingSessions).values(sessionValues);
      console.log(`[linkDeposit] Created enrollment ${newEnrollment.id} + 6 sessions for user ${ctx.user!.id} (${userEmail})`);
      
      // Enroll in drip sequence
      await enrollUserInSequence(userEmail, ctx.user!.name ?? null, "reclaim_6_week");
    }

    return { linked: true };
  }),
});


