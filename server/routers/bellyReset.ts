import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { adminProcedure, publicProcedure, router } from "../_core/trpc";
import { fireMetaPixelLead } from "../metaCapi";
import { metaTrackingInputSchema } from "@shared/metaTracking";
import { enforcePublicFormGuard } from "../../lib/formSpam";
import {
  BELLY_TYPES,
  parseBellyType,
  parseCheckins,
} from "@shared/bellyReset";
import {
  getBellyResetStartDate,
  listBellyResetSignups,
  saveBellyResetCheckins,
  setBellyResetStartDate,
  signupBellyReset,
} from "../bellyReset";
import { listBellyResetEmailDrafts } from "../emails/bellyReset";

const spamInputSchema = z.object({
  companyWebsite: z.string().max(300).optional(),
  formStartedAt: z.number().optional(),
});

const checkinsSchema = z.object({
  days: z.array(
    z.object({
      fuel: z.boolean(),
      move: z.boolean(),
      reset: z.boolean(),
    })
  ),
  scoreDay1: z.number().nullable(),
  scoreDay5: z.number().nullable(),
});

export const bellyResetRouter = router({
  publicState: publicProcedure.query(async () => {
    const startDate = await getBellyResetStartDate();
    return { startDate };
  }),

  signup: publicProcedure
    .input(
      z
        .object({
          email: z.string().email(),
          firstName: z.string().min(1).max(120),
          bellyType: z.string().max(40).optional(),
        })
        .merge(metaTrackingInputSchema)
        .merge(spamInputSchema)
    )
    .mutation(async ({ input, ctx }) => {
      if (
        enforcePublicFormGuard({
          req: ctx.req,
          bucket: "belly-reset",
          spam: {
            honeypot: input.companyWebsite,
            formStartedAt: input.formStartedAt,
            name: input.firstName,
            email: input.email,
          },
        }) === "drop"
      ) {
        return { success: true as const, claimToken: "", startDate: await getBellyResetStartDate() };
      }

      try {
        const saved = await signupBellyReset({
          email: input.email,
          firstName: input.firstName,
          bellyType: input.bellyType,
        });

        await fireMetaPixelLead({
          customerEmail: input.email,
          customerName: input.firstName,
          contentName: "5-Day Belly Reset",
          eventSourceUrl: "https://mindandbodyresetcoach.com/belly-reset",
          eventId: input.eventId,
          req: ctx.req,
          fbc: input.fbc,
          fbp: input.fbp,
        });

        return { success: true as const, ...saved };
      } catch (err) {
        console.error("[Belly Reset] signup failed:", err);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "We couldn't save your signup. Please try again.",
        });
      }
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

  adminOverview: adminProcedure.query(async () => {
    const startDate = await getBellyResetStartDate();
    const signups = await listBellyResetSignups();
    return {
      startDate,
      signups,
      emails: listBellyResetEmailDrafts(startDate),
      bellyTypes: BELLY_TYPES,
    };
  }),

  adminSetStartDate: adminProcedure
    .input(z.object({ startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }))
    .mutation(async ({ input }) => {
      const startDate = await setBellyResetStartDate(input.startDate);
      return { startDate };
    }),

  adminPreviewEmail: adminProcedure
    .input(
      z.object({
        step: z.number().int().min(0).max(5),
        bellyType: z.string().optional(),
      })
    )
    .query(async ({ input }) => {
      const startDate = await getBellyResetStartDate();
      const { buildBellyResetEmail } = await import("../emails/bellyReset");
      return buildBellyResetEmail({
        step: input.step,
        firstName: "Friend",
        bellyType: parseBellyType(input.bellyType),
        startDate,
      });
    }),
});
