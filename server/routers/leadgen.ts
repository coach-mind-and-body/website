import { z } from "zod";
import { desc, eq, like } from "drizzle-orm";
import { publicProcedure, adminProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { subscribers } from "../../drizzle/schema";
import { resendSubscribe } from "../resendSubscribe";
import { sendSnackHackEmail, sendTransactionalEmail } from "../notifications";
import { enrollUserInSequence, SNACK_HACK_SEQUENCE_ID, FOOD_QUIZ_SEQUENCE_ID, BELLY_QUIZ_SEQUENCE_ID } from "../sequences";
import {
  addBellyQuizSubscriberSegment,
  attachBellyQuizSubscriber,
  drizzleBellyQuizLeadStore,
  listBellyQuizLeadsForAdmin,
  saveBellyQuizLead,
} from "../bellyQuizLeads";
import { BELLY_QUIZ_QUESTIONS, isBellyAnswerLetter } from "@shared/bellyQuiz";
import { BELLY_QUIZ_SEQUENCE_STEPS } from "../emails/bellyQuizSequence";
import { sendMarketingEmail } from "../emailMarketing";
import { getRealFoodResetConfirmationEmail, getRealFoodResetReasonLine } from "../emails/realFoodReset";
import {
  REAL_FOOD_RESET,
  REAL_FOOD_RESET_OFFER_SEQUENCE_ID,
  REAL_FOOD_RESET_SEQUENCE_ID,
} from "@shared/realFoodReset";
import { enrollRealFoodResetByEmail } from "../realFoodResetChallenge";
import { 
  getFoodQuizRebalancerEmail, 
  getFoodQuizDoerEmail, 
  getFoodQuizAchieverEmail, 
  getFoodQuizFeelerEmail 
} from "../emails/foodQuizResults";
import { fireMetaPixelLead } from "../metaCapi";
import { metaTrackingInputSchema } from "@shared/metaTracking";
import { getClientIp, rateLimit } from "../../lib/rateLimit";
import { enforcePublicFormGuard } from "../../lib/formSpam";
import { TRPCError } from "@trpc/server";
import {
  HOLIDAY_COACH_EMAIL,
  HOLIDAY_EVENT_SOURCE,
  HOLIDAY_LEAD_NAME,
  holidayApplicationSchema,
  isHolidayHoneypot,
} from "@shared/holidayCoaching";
import { saveHolidayApplication } from "../holidayApplication";
import { buildHolidayApplicantEmail, buildHolidayCoachEmail } from "../emails/holidayApplication";

const spamInputSchema = z.object({
  companyWebsite: z.string().max(300).optional(),
  formStartedAt: z.number().optional(),
});

const leadInputSchema = z.object({
  email: z.string().email(),
  firstName: z.string().optional(),
  contentName: z.string(),
  eventSourceUrl: z.string().optional(),
}).merge(metaTrackingInputSchema).merge(spamInputSchema);

async function addSubscriberSegment(email: string, firstName: string | undefined, segment: string) {
  const db = await getDb();
  if (!db) {
    throw new Error("Database unavailable — lead not saved");
  }

  const normalizedEmail = email.toLowerCase().trim();
  const existingSub = await db
    .select()
    .from(subscribers)
    .where(eq(subscribers.email, normalizedEmail))
    .limit(1);

  if (existingSub.length > 0) {
    let currentSegments: string[] = [];
    try {
      currentSegments = existingSub[0].segments ? JSON.parse(existingSub[0].segments) : [];
      if (!Array.isArray(currentSegments)) currentSegments = [];
    } catch {
      currentSegments = [];
    }
    if (!currentSegments.includes(segment)) {
      currentSegments.push(segment);
      await db
        .update(subscribers)
        .set({
          segments: JSON.stringify(currentSegments),
          // Keep newest first name if provided
          firstName: firstName?.trim() || existingSub[0].firstName,
        })
        .where(eq(subscribers.id, existingSub[0].id));
    }
  } else {
    await db.insert(subscribers).values({
      email: normalizedEmail,
      firstName: firstName?.trim() || null,
      segments: JSON.stringify([segment]),
    });
  }
}

export const leadgenRouter = router({
  subscribeSnackHack: publicProcedure
    .input(z.object({
      email: z.string().email(),
      firstName: z.string().optional(),
    }).merge(metaTrackingInputSchema).merge(spamInputSchema))
    .mutation(async ({ input, ctx }) => {
      if (
        enforcePublicFormGuard({
          req: ctx.req,
          bucket: "snack-hack",
          spam: {
            honeypot: input.companyWebsite,
            formStartedAt: input.formStartedAt,
            name: input.firstName,
            email: input.email,
          },
        }) === "drop"
      ) {
        return { success: true };
      }
      // 1) Persist lead FIRST so admin always has the contact even if Meta/email fail.
      //    (Previously Meta CAPI ran before DB — pixel could count a Lead with no row.)
      try {
        await addSubscriberSegment(input.email, input.firstName, "leadgen_snack_hack");
      } catch (e) {
        console.error("[LeadGen] CRITICAL: failed to save snack-hack subscriber:", e);
        throw new Error("We couldn't save your download. Please try again.");
      }

      // 2) Email / list providers (non-fatal)
      const result = await resendSubscribe({
        email: input.email,
        firstName: input.firstName,
      });

      if (!result.success) {
        console.error("[LeadGen] Resend subscribe error:", result.error);
      }

      try {
        const { ENV } = await import("../_core/env");
        const { Resend } = await import("resend");
        if (ENV.resendApiKey) {
          const resend = new Resend(ENV.resendApiKey);
          await resend.events.send({
            event: "snack_hack_downloaded",
            email: input.email,
          });
        }
      } catch (e) {
        console.error("[LeadGen] Failed to fire resend event:", e);
      }

      await sendSnackHackEmail({
        clientEmail: input.email,
        clientName: input.firstName || "Friend",
      });

      const enrolled = await enrollUserInSequence(
        input.email,
        input.firstName ?? null,
        SNACK_HACK_SEQUENCE_ID
      );
      if (!enrolled) {
        console.error(
          "[LeadGen] Failed to enroll snack-hack lead in nurture sequence:",
          input.email
        );
      }

      // 3) Meta CAPI last (browser pixel also fires after success client-side with same eventId)
      await fireMetaPixelLead({
        customerEmail: input.email,
        customerName: input.firstName,
        contentName: "Snack Hack Download",
        eventSourceUrl: "https://mindandbodyresetcoach.com/snack-hack",
        eventId: input.eventId,
        req: ctx.req,
        fbc: input.fbc,
        fbp: input.fbp,
      });

      return { success: true };
    }),

  submitFoodQuiz: publicProcedure
    .input(leadInputSchema.extend({
      resultLetter: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      if (
        enforcePublicFormGuard({
          req: ctx.req,
          bucket: "food-quiz",
          spam: {
            honeypot: input.companyWebsite,
            formStartedAt: input.formStartedAt,
            name: input.firstName,
            email: input.email,
          },
        }) === "drop"
      ) {
        return { success: true };
      }
      try {
        await addSubscriberSegment(input.email, input.firstName, "leadgen_food_quiz");
      } catch (e) {
        console.error("[LeadGen] CRITICAL: failed to save food-quiz subscriber:", e);
        throw new Error("We couldn't save your quiz. Please try again.");
      }

      await fireMetaPixelLead({
        customerEmail: input.email,
        customerName: input.firstName,
        contentName: "Food Quiz",
        eventSourceUrl: input.eventSourceUrl ?? "https://mindandbodyresetcoach.com/food-quiz",
        eventId: input.eventId,
        req: ctx.req,
        fbc: input.fbc,
        fbp: input.fbp,
      });

      // Send initial Result Email
      let emailTemplate;
      if (input.resultLetter === "A") emailTemplate = getFoodQuizRebalancerEmail;
      else if (input.resultLetter === "B") emailTemplate = getFoodQuizDoerEmail;
      else if (input.resultLetter === "C") emailTemplate = getFoodQuizAchieverEmail;
      else if (input.resultLetter === "D") emailTemplate = getFoodQuizFeelerEmail;

      if (emailTemplate) {
        const content = emailTemplate(input.firstName || "Friend");
        await sendTransactionalEmail({
          to: input.email,
          toName: input.firstName || "Friend",
          subject: content.subject,
          htmlBody: content.html,
          textBody: "Please view this email in an HTML-compatible client.",
        });
      }

      // Enroll in the nurture sequence
      await enrollUserInSequence(
        input.email,
        input.firstName ?? null,
        FOOD_QUIZ_SEQUENCE_ID
      );

      return { success: true };
    }),

  submitBellyQuiz: publicProcedure
    .input(
      leadInputSchema.extend({
        firstName: z.string().min(1),
        answers: z.array(z.string()).length(BELLY_QUIZ_QUESTIONS.length),
      })
    )
    .mutation(async ({ input, ctx }) => {
      if (
        enforcePublicFormGuard({
          req: ctx.req,
          bucket: "belly-quiz",
          spam: {
            honeypot: input.companyWebsite,
            formStartedAt: input.formStartedAt,
            name: input.firstName,
            email: input.email,
          },
        }) === "drop"
      ) {
        return { success: true as const, dropped: true as const };
      }

      if (!input.answers.every(isBellyAnswerLetter)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Please answer all 8 questions." });
      }

      const store = await drizzleBellyQuizLeadStore();
      let saved;
      try {
        saved = await saveBellyQuizLead(store, {
          email: input.email,
          firstName: input.firstName,
          answers: input.answers,
        });
      } catch (e) {
        console.error("[LeadGen] CRITICAL: failed to save belly-quiz lead:", e);
        throw new Error("We couldn't save your quiz. Please try again.");
      }

      try {
        const subscriberId = await addBellyQuizSubscriberSegment(
          input.email,
          input.firstName,
          saved.scored.tag
        );
        if (subscriberId != null) {
          await attachBellyQuizSubscriber(store, saved.lead.id, subscriberId);
        }
      } catch (e) {
        console.error("[LeadGen] Failed to tag belly-quiz subscriber:", e);
      }

      // Enroll only this quiz taker. Deploy never backfills or emails existing contacts.
      if (saved.created) {
        const enrolled = await enrollUserInSequence(
          input.email.toLowerCase().trim(),
          input.firstName.trim(),
          BELLY_QUIZ_SEQUENCE_ID
        );
        if (!enrolled) {
          console.error("[LeadGen] Failed to enroll belly-quiz lead in nurture sequence:", input.email);
        }
      }

      await fireMetaPixelLead({
        customerEmail: input.email,
        customerName: input.firstName,
        contentName: "Belly Quiz",
        eventSourceUrl: input.eventSourceUrl ?? "https://mindandbodyresetcoach.com/belly-quiz",
        eventId: input.eventId,
        req: ctx.req,
        fbc: input.fbc,
        fbp: input.fbp,
      });

      return {
        success: true as const,
        dropped: false as const,
        tag: saved.scored.tag,
        scores: saved.scored.scores,
        resultToken: saved.lead.resultToken,
        firstName: saved.lead.firstName,
      };
    }),

  getBellyQuizResult: publicProcedure
    .input(z.object({ token: z.string().min(8).max(64) }))
    .query(async ({ input }) => {
      const store = await drizzleBellyQuizLeadStore();
      const lead = await store.findByToken(input.token);
      if (!lead) return null;
      return {
        firstName: lead.firstName,
        tag: lead.bellyType,
        resultToken: lead.resultToken,
      };
    }),

  adminListBellyQuiz: adminProcedure.query(async () => {
    return listBellyQuizLeadsForAdmin();
  }),

  adminBellyQuizSequence: adminProcedure.query(async () => {
    return BELLY_QUIZ_SEQUENCE_STEPS;
  }),

  submitJoin: publicProcedure
    .input(leadInputSchema)
    .mutation(async ({ input, ctx }) => {
      if (
        enforcePublicFormGuard({
          req: ctx.req,
          bucket: "join",
          spam: {
            honeypot: input.companyWebsite,
            formStartedAt: input.formStartedAt,
            name: input.firstName,
            email: input.email,
          },
        }) === "drop"
      ) {
        return { success: true };
      }
      try {
        await addSubscriberSegment(input.email, input.firstName, "leadgen_join");
      } catch (e) {
        console.error("[LeadGen] CRITICAL: failed to save join subscriber:", e);
        throw new Error("We couldn't save your signup. Please try again.");
      }

      await fireMetaPixelLead({
        customerEmail: input.email,
        customerName: input.firstName,
        contentName: "Join the Community - Email Sign-Up",
        eventSourceUrl: input.eventSourceUrl ?? "https://mindandbodyresetcoach.com/join",
        eventId: input.eventId,
        req: ctx.req,
        fbc: input.fbc,
        fbp: input.fbp,
      });

      return { success: true };
    }),

  subscribeRealFoodReset: publicProcedure
    .input(leadInputSchema)
    .mutation(async ({ input, ctx }) => {
      if (
        enforcePublicFormGuard({
          req: ctx.req,
          bucket: "real-food-reset",
          spam: {
            honeypot: input.companyWebsite,
            formStartedAt: input.formStartedAt,
            name: input.firstName,
            email: input.email,
          },
        }) === "drop"
      ) {
        return { success: true, claimToken: "" };
      }
      // Refuse before any list write or email. enroll throws once the challenge has ended or is archived.
      const enrolled = await enrollRealFoodResetByEmail(input.email);
      const claimToken = enrolled.claimToken;

      try {
        await addSubscriberSegment(input.email, input.firstName, REAL_FOOD_RESET.segment);
      } catch (e) {
        console.error("[LeadGen] CRITICAL: failed to save Real Food Reset subscriber:", e);
        throw new Error("We couldn't save your signup. Please try again.");
      }

      const result = await resendSubscribe({
        email: input.email,
        firstName: input.firstName,
      });
      if (!result.success) {
        console.error("[LeadGen] Resend subscribe error (Real Food Reset):", result.error);
      }

      const firstName = input.firstName?.trim() || "friend";
      try {
        await enrollUserInSequence(input.email, firstName, REAL_FOOD_RESET_SEQUENCE_ID);
        await enrollUserInSequence(input.email, firstName, REAL_FOOD_RESET_OFFER_SEQUENCE_ID);
      } catch (e) {
        console.error("[LeadGen] Real Food Reset email sequence enroll failed:", e);
      }

      const confirmation = getRealFoodResetConfirmationEmail(firstName, claimToken);
      const sent = await sendMarketingEmail({
        to: input.email,
        toName: firstName,
        subject: confirmation.subject,
        htmlBody: confirmation.html,
        textBody: confirmation.text,
        reasonLine: getRealFoodResetReasonLine("real_food_reset"),
        tags: [
          { name: "campaign", value: "real_food_reset" },
          { name: "email", value: "confirmation" },
        ],
      });
      if (!sent.ok && !sent.skipped) {
        console.error("[LeadGen] Real Food Reset confirmation email failed:", sent.error);
      }

      await fireMetaPixelLead({
        customerEmail: input.email,
        customerName: input.firstName,
        contentName: REAL_FOOD_RESET.name,
        eventSourceUrl:
          input.eventSourceUrl ?? `https://mindandbodyresetcoach.com${REAL_FOOD_RESET.path}`,
        eventId: input.eventId,
        req: ctx.req,
        fbc: input.fbc,
        fbp: input.fbp,
      });

      return { success: true, claimToken };
    }),

  adminListSnackHack: adminProcedure.query(async () => {
    const db = await getDb();
    if (!db) return [];

    const rows = await db
      .select({
        id: subscribers.id,
        email: subscribers.email,
        firstName: subscribers.firstName,
        segments: subscribers.segments,
        createdAt: subscribers.createdAt,
      })
      .from(subscribers)
      .where(like(subscribers.segments, "%leadgen_snack_hack%"))
      .orderBy(desc(subscribers.createdAt));

    return rows;
  }),

  adminDeleteSnackHack: adminProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");

      const [row] = await db
        .select()
        .from(subscribers)
        .where(eq(subscribers.id, input.id))
        .limit(1);

      if (!row) return { success: true };

      const segments: string[] = row.segments ? JSON.parse(row.segments) : [];
      const remaining = segments.filter((s) => s !== "leadgen_snack_hack");

      if (remaining.length === 0) {
        await db.delete(subscribers).where(eq(subscribers.id, input.id));
      } else {
        await db
          .update(subscribers)
          .set({ segments: JSON.stringify(remaining) })
          .where(eq(subscribers.id, input.id));
      }

      return { success: true };
    }),

  adminListRealFoodReset: adminProcedure.query(async () => {
    const db = await getDb();
    if (!db) return [];

    const rows = await db
      .select({
        id: subscribers.id,
        email: subscribers.email,
        firstName: subscribers.firstName,
        segments: subscribers.segments,
        createdAt: subscribers.createdAt,
      })
      .from(subscribers)
      .where(like(subscribers.segments, `%${REAL_FOOD_RESET.segment}%`))
      .orderBy(desc(subscribers.createdAt));

    return rows;
  }),

  adminDeleteRealFoodReset: adminProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");

      const [row] = await db
        .select()
        .from(subscribers)
        .where(eq(subscribers.id, input.id))
        .limit(1);

      if (!row) return { success: true };

      const segments: string[] = row.segments ? JSON.parse(row.segments) : [];
      const remaining = segments.filter((s) => s !== REAL_FOOD_RESET.segment);

      if (remaining.length === 0) {
        await db.delete(subscribers).where(eq(subscribers.id, input.id));
      } else {
        await db
          .update(subscribers)
          .set({ segments: JSON.stringify(remaining) })
          .where(eq(subscribers.id, input.id));
      }

      return { success: true };
    }),

  submitHolidayApplication: publicProcedure
    .input(holidayApplicationSchema)
    .mutation(async ({ input, ctx }) => {
      const ip = getClientIp(ctx.req);
      const limit = rateLimit(`holiday-app:${ip}`, 8, 60 * 60 * 1000);
      if (!limit.allowed) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: "Too many applications from this connection. Please wait an hour and try again.",
        });
      }

      if (isHolidayHoneypot(input.companyWebsite)) {
        return { success: true as const, stored: false };
      }

      await saveHolidayApplication(input);

      const coach = buildHolidayCoachEmail(input);
      const applicant = buildHolidayApplicantEmail(input.fullName);
      const firstName = input.fullName;

      try {
        const coachSent = await sendTransactionalEmail({
          to: HOLIDAY_COACH_EMAIL,
          toName: "Lee Anne",
          subject: coach.subject,
          htmlBody: coach.html,
          textBody: coach.text,
          replyTo: input.email,
        });
        if (!coachSent) {
          console.error("[Holiday] Coach email was not sent for", input.email);
        }
      } catch (err) {
        console.error("[Holiday] Coach email failed for", input.email, err);
      }

      try {
        const applicantSent = await sendTransactionalEmail({
          to: input.email,
          toName: firstName,
          subject: applicant.subject,
          htmlBody: applicant.html,
          textBody: applicant.text,
        });
        if (!applicantSent) {
          console.error("[Holiday] Applicant email was not sent for", input.email);
        }
      } catch (err) {
        console.error("[Holiday] Applicant email failed for", input.email, err);
      }

      await fireMetaPixelLead({
        customerEmail: input.email,
        customerName: input.fullName,
        customerPhone: input.phone,
        contentName: HOLIDAY_LEAD_NAME,
        eventSourceUrl: input.eventSourceUrl ?? HOLIDAY_EVENT_SOURCE,
        eventId: input.eventId,
        req: ctx.req,
        fbc: input.fbc,
        fbp: input.fbp,
      });

      return { success: true as const, stored: true };
    }),
});
