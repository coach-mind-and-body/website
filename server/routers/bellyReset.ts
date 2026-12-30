import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { adminProcedure, publicProcedure, router } from "../_core/trpc";
import { fireMetaPixelLead } from "../metaCapi";
import { metaTrackingInputSchema } from "@shared/metaTracking";
import { enforcePublicFormGuard } from "../../lib/formSpam";
import { BELLY_RESET_UTM_KEYS, BELLY_TYPES, parseBellyType, parseCheckins, parseScorecard } from "@shared/bellyReset";
import {
  drawGiveawayWinner,
  enterGiveaway,
  getBellyResetSettings,
  listBellyResetSignups,
  listGiveawayDraws,
  getBellyResetEnrollmentStatus,
  getChallengeDayContent,
  listGiveawayEntries,
  listRampGoals,
  listRemarketingEmails,
  lookupPaidBellyResetClaim,
  previewRemarketingEmail,
  processRemarketingEmails,
  saveBellyResetCheckins,
  saveBellyResetScorecard,
  saveRampGoal,
  saveRemarketingAdminSettings,
  saveRemarketingEmail,
  sendRemarketingTest,
  setBellyResetDates,
  setRemarketingEnabled,
  signupRampUp,
} from "../bellyReset";
import { listBellyResetEmailDrafts } from "../emails/bellyReset";
import {
  bellyResetCheckoutClosedMessage,
  createBellyResetCheckoutSession,
  getBellyResetStripe,
  isBellyResetStripeConfigured,
} from "../bellyResetCheckout";

const spamInputSchema = z.object({
  companyWebsite: z.string().max(300).optional(),
  formStartedAt: z.number().optional(),
});

const scorecardSchema = z.object({
  energy: z.number(),
  sleep: z.number(),
  cravings: z.number(),
  bloating: z.number(),
  mood: z.number(),
});

const checkinsSchema = z.object({
  days: z.array(z.object({ fuel: z.boolean(), move: z.boolean(), reset: z.boolean() })),
  scoreDay0: scorecardSchema.nullable(),
  scoreDay1: scorecardSchema.nullable(),
  scoreDay5: scorecardSchema.nullable(),
});

export const bellyResetRouter = router({
  enrollmentStatus: publicProcedure
    .input(z.object({ email: z.string().email() }))
    .query(async ({ input }) => getBellyResetEnrollmentStatus(input.email)),

  dayContent: publicProcedure
    .input(z.object({ day: z.number().int().min(1).max(5) }))
    .query(({ input }) => getChallengeDayContent(input.day)),

  publicState: publicProcedure.query(async () => {
    const settings = await getBellyResetSettings();
    return {
      ...settings,
      checkoutConfigured: isBellyResetStripeConfigured(),
      checkoutClosedMessage: bellyResetCheckoutClosedMessage(),
    };
  }),

  createCheckout: publicProcedure
    .input(
      z
        .object({
          bellyType: z.string().max(40).optional(),
          ref: z.string().max(24).optional(),
          utm_source: z.string().max(200).optional(),
          utm_medium: z.string().max(200).optional(),
          utm_campaign: z.string().max(200).optional(),
          utm_content: z.string().max(200).optional(),
          utm_term: z.string().max(200).optional(),
        })
        .merge(metaTrackingInputSchema)
    )
    .mutation(async ({ input, ctx }) => {
      if (
        enforcePublicFormGuard({
          req: ctx.req,
          bucket: "belly-reset",
          spam: {},
        }) === "drop"
      ) {
        return { success: true as const, url: null as string | null };
      }
      if (!isBellyResetStripeConfigured()) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: bellyResetCheckoutClosedMessage(),
        });
      }
      try {
        const origin = (ctx.req.headers.get("origin") as string) || "https://mindandbodyresetcoach.com";
        const loggedInEmail = ctx.user?.email?.trim().toLowerCase() || undefined;
        const utm = Object.fromEntries(
          BELLY_RESET_UTM_KEYS.map((key) => [key, input[key]]).filter(([, value]) => Boolean(value))
        );
        const session = await createBellyResetCheckoutSession({
          customerEmail: loggedInEmail,
          userId: ctx.user?.id ?? null,
          bellyType: input.bellyType,
          referralCode: input.ref,
          utm,
          origin,
        });
        if (loggedInEmail) {
          await fireMetaPixelLead({
            customerEmail: loggedInEmail,
            customerName: ctx.user?.name,
            contentName: "5-Day Belly Reset",
            eventSourceUrl: "https://mindandbodyresetcoach.com/belly-reset",
            eventId: input.eventId,
            req: ctx.req,
            fbc: input.fbc,
            fbp: input.fbp,
          });
        }
        return { success: true as const, url: session.url };
      } catch (err) {
        console.error("[Belly Reset] checkout failed:", err);
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: err instanceof Error ? err.message : bellyResetCheckoutClosedMessage(),
        });
      }
    }),

  confirmCheckout: publicProcedure
    .input(z.object({ sessionId: z.string().min(8).max(255) }))
    .mutation(async ({ input }) => {
      if (!isBellyResetStripeConfigured()) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: bellyResetCheckoutClosedMessage() });
      }
      const stripe = getBellyResetStripe();
      const session = await stripe.checkout.sessions.retrieve(input.sessionId);
      return lookupPaidBellyResetClaim(session);
    }),

  signupRamp: publicProcedure
    .input(
      z
        .object({
          email: z.string().email(),
          firstName: z.string().min(1).max(120),
          bellyType: z.string().max(40).optional(),
        })
        .merge(spamInputSchema)
    )
    .mutation(async ({ input, ctx }) => {
      if (
        enforcePublicFormGuard({
          req: ctx.req,
          bucket: "belly-ramp",
          spam: {
            honeypot: input.companyWebsite,
            formStartedAt: input.formStartedAt,
            name: input.firstName,
            email: input.email,
          },
        }) === "drop"
      ) {
        return { success: true as const };
      }
      return signupRampUp(input);
    }),

  enterGiveaway: publicProcedure
    .input(
      z
        .object({
          name: z.string().min(1).max(120),
          email: z.string().email(),
          posted: z.string().min(1).max(2000),
          link: z.string().max(1000).optional(),
        })
        .merge(spamInputSchema)
    )
    .mutation(async ({ input, ctx }) => {
      if (
        enforcePublicFormGuard({
          req: ctx.req,
          bucket: "belly-giveaway",
          spam: {
            honeypot: input.companyWebsite,
            formStartedAt: input.formStartedAt,
            name: input.name,
            email: input.email,
          },
        }) === "drop"
      ) {
        return { success: true as const, dayDate: "" };
      }
      return enterGiveaway(input);
    }),

  saveCheckins: publicProcedure
    .input(
      z.object({
        email: z.string().email(),
        claimToken: z.string().min(8).max(64),
        checkins: checkinsSchema,
      })
    )
    .mutation(async ({ input }) => {
      return saveBellyResetCheckins({
        email: input.email,
        claimToken: input.claimToken,
        checkins: parseCheckins(input.checkins),
      });
    }),

  saveScorecard: publicProcedure
    .input(
      z.object({
        email: z.string().email(),
        claimToken: z.string().min(8).max(64),
        which: z.enum(["scoreDay0", "scoreDay1", "scoreDay5"]),
        score: scorecardSchema,
      })
    )
    .mutation(async ({ input }) => {
      const score = parseScorecard(input.score);
      if (!score) throw new TRPCError({ code: "BAD_REQUEST", message: "Scorecard is incomplete" });
      return saveBellyResetScorecard({ ...input, score });
    }),

  adminOverview: adminProcedure.query(async () => {
    const settings = await getBellyResetSettings();
    const signups = await listBellyResetSignups();
    return {
      ...settings,
      signups,
      emails: listBellyResetEmailDrafts(settings.startDate),
      bellyTypes: BELLY_TYPES,
      rampGoals: await listRampGoals(),
      giveawayEntries: await listGiveawayEntries(),
      giveawayDraws: await listGiveawayDraws(),
      remarketingEmails: await listRemarketingEmails(),
    };
  }),

  adminSetDates: adminProcedure
    .input(
      z.object({
        startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        rampStartDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        rampEndDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      })
    )
    .mutation(async ({ input }) => setBellyResetDates(input)),

  adminSetStartDate: adminProcedure
    .input(z.object({ startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }))
    .mutation(async ({ input }) => {
      const settings = await setBellyResetDates({ startDate: input.startDate });
      return { startDate: settings.startDate };
    }),

  adminSaveRampGoal: adminProcedure
    .input(
      z.object({
        dayIndex: z.number().int().min(1).max(14),
        subject: z.string().min(1).max(255),
        body: z.string().min(1),
        weekChallenge: z.string().optional(),
      })
    )
    .mutation(async ({ input }) => {
      await saveRampGoal(input);
      return { success: true as const };
    }),

  adminDrawGiveaway: adminProcedure
    .input(z.object({ dayDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }))
    .mutation(async ({ input }) => drawGiveawayWinner(input.dayDate)),

  adminPreviewEmail: adminProcedure
    .input(z.object({ step: z.number().int().min(0).max(6), bellyType: z.string().optional() }))
    .query(async ({ input }) => {
      const settings = await getBellyResetSettings();
      const { buildBellyResetEmail } = await import("../emails/bellyReset");
      return buildBellyResetEmail({
        step: input.step,
        firstName: "Friend",
        bellyType: parseBellyType(input.bellyType),
        startDate: settings.startDate,
        referralCode: "sample",
        kickstartToken: "sample-kickstart-token",
      });
    }),

  adminSetRemarketing: adminProcedure
    .input(z.object({ enabled: z.boolean() }))
    .mutation(async ({ input }) => ({ enabled: await setRemarketingEnabled(input.enabled) })),

  adminPreviewRemarketingEmail: adminProcedure
    .input(z.object({ step: z.number().int().min(0).max(4) }))
    .query(async ({ input }) => previewRemarketingEmail(input.step)),

  adminSaveRemarketingEmail: adminProcedure
    .input(
      z.object({
        step: z.number().int().min(0).max(4),
        subject: z.string().min(1).max(255),
        preview: z.string().min(1).max(255),
        body: z.string().min(1),
        ctaLabel: z.string().min(1).max(255),
        secondaryCtaLabel: z.string().max(255).nullable().optional(),
      })
    )
    .mutation(async ({ input }) => saveRemarketingEmail(input)),

  adminSaveRemarketingSettings: adminProcedure
    .input(
      z.object({
        appDownloadUrl: z.string().max(1000).optional(),
        facebookGroupUrl: z.string().max(1000).optional(),
        kickstartDeadline: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/).optional(),
      })
    )
    .mutation(async ({ input }) => saveRemarketingAdminSettings(input)),

  adminSendRemarketingTest: adminProcedure
    .input(z.object({ step: z.number().int().min(0).max(4) }))
    .mutation(async ({ input, ctx }) => {
      const to = ctx.user?.email?.trim();
      if (!to) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Your admin account has no email address." });
      }
      return sendRemarketingTest(to, input.step);
    }),

  adminSendRemarketingNow: adminProcedure
    .input(z.object({ step: z.number().int().min(0).max(4).default(0) }))
    .mutation(async ({ input }) => processRemarketingEmails({ forceStep: input.step })),
});
