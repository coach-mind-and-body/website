import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { cookies } from "next/headers";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { ENV } from "../_core/env";
import { seasonalCampaignDays, seasonalCampaigns, seasonalCampaignSignups } from "../../drizzle/schema";
import {
  CAMPAIGN_GIFT_TYPES,
  DEFAULT_CAMPAIGN_TIMEZONE,
  buildDayViews,
  campaignDayCount,
  campaignDayPath,
  defaultPushText,
  isCampaignSlug,
  isInAppWindow,
  summarizeCampaign,
  zonedMidnightUtc,
} from "@shared/campaigns";
import { absoluteUrl } from "@shared/brand";
import { sendCampaignTestPush } from "../campaignPush";
import { metaTrackingInputSchema } from "@shared/metaTracking";
import { getClientIp, rateLimit } from "../../lib/rateLimit";
import { enforcePublicFormGuard } from "../../lib/formSpam";
import {
  SIGNUP_COOKIE_MAX_AGE,
  calendarFor,
  findSignup,
  loadCampaignById,
  loadCampaignBySlug,
  readCookie,
  giftFileName,
  signGiftLink,
  signSignupCookie,
  signupCookieName,
  verifySignupCookie,
} from "../campaigns";

async function requireDb() {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable." });
  return db;
}

function isDuplicate(err: unknown): boolean {
  const text = String((err as { code?: string })?.code ?? "") + String(err);
  return text.includes("ER_DUP_ENTRY") || text.includes("Duplicate entry");
}

/** Every signup joins the newsletter list. Never blocks the signup itself. */
async function joinNewsletterList(
  db: Awaited<ReturnType<typeof requireDb>>,
  data: { email: string; firstName?: string | null; campaignSlug: string }
) {
  try {
    const { addGiftCalendarSubscriber } = await import("../newsletterAudience");
    await addGiftCalendarSubscriber(db, data);
  } catch (err) {
    console.error("[Campaign] could not add signup to the newsletter list:", err);
  }
}

const slugInput = z.object({ slug: z.string().min(3).max(80) });
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

/** Insert or find a signup. Returns isNew so lead events fire only once per person. */
async function upsertSignup(
  db: Awaited<ReturnType<typeof requireDb>>,
  campaignId: number,
  data: { email: string; firstName?: string | null; source: "web" | "app"; userId?: number | null }
) {
  const email = data.email.trim().toLowerCase();
  const existing = await findSignup(db, campaignId, { email });
  if (existing) {
    const patch: { firstName?: string; userId?: number } = {};
    if (!existing.firstName && data.firstName?.trim()) patch.firstName = data.firstName.trim();
    if (!existing.userId && data.userId) patch.userId = data.userId;
    if (Object.keys(patch).length) {
      await db.update(seasonalCampaignSignups).set(patch).where(eq(seasonalCampaignSignups.id, existing.id));
    }
    return { signup: { ...existing, ...patch }, isNew: false };
  }
  try {
    await db.insert(seasonalCampaignSignups).values({
      campaignId,
      email,
      firstName: data.firstName?.trim() || null,
      source: data.source,
      userId: data.userId ?? null,
    });
  } catch (err) {
    if (!isDuplicate(err)) throw err;
    const row = await findSignup(db, campaignId, { email });
    if (row) return { signup: row, isNew: false };
    throw err;
  }
  const row = await findSignup(db, campaignId, { email });
  if (!row) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Signup was not saved." });
  return { signup: row, isNew: true };
}

const dayInput = z.object({
  id: z.number().int().positive().optional(),
  campaignId: z.number().int().positive(),
  dayNumber: z.number().int().min(1).max(60),
  title: z.string().min(1).max(255),
  teaser: z.string().max(255).nullable().optional(),
  description: z.string().max(5000).nullable().optional(),
  giftType: z.enum(CAMPAIGN_GIFT_TYPES),
  giftUrl: z.string().max(1000).nullable().optional(),
  recipeBody: z.string().max(60000).nullable().optional(),
  imageUrl: z.string().max(1000).nullable().optional(),
  isBonus: z.boolean().default(false),
  pushMessage: z.string().max(240).nullable().optional(),
});

const campaignInput = z.object({
  id: z.number().int().positive().optional(),
  slug: z.string().refine(isCampaignSlug, "Use lowercase letters, numbers and dashes"),
  title: z.string().min(1).max(255),
  subtitle: z.string().max(2000).nullable().optional(),
  theme: z.string().min(1).max(40),
  startDate: dateStr,
  timezone: z.string().min(1).max(64).default(DEFAULT_CAMPAIGN_TIMEZONE),
  isActive: z.boolean(),
  pushEnabled: z.boolean().optional(),
});

const uploadInput = z.object({
  campaignId: z.number().int().positive(),
  fileName: z.string().min(1).max(255),
  mimeType: z.string().min(1).max(120),
  base64Data: z.string().min(1),
});

function randomSuffix() {
  return Math.random().toString(36).slice(2, 10);
}

function safeExt(fileName: string, fallback: string) {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  return /^[a-z0-9]{1,8}$/.test(ext) ? ext : fallback;
}

export const seasonalCampaignsRouter = router({
  /** Public: the calendar for whoever is asking. Gift content only for signups and only once unlocked. */
  getCalendar: publicProcedure.input(slugInput).query(async ({ ctx, input }) => {
    if (!isCampaignSlug(input.slug)) return null;
    const db = await requireDb();
    const loaded = await loadCampaignBySlug(db, input.slug);
    if (!loaded || !loaded.campaign.isActive) return null;
    const cookieId = verifySignupCookie(
      ENV.cookieSecret,
      loaded.campaign.id,
      readCookie(ctx.req, signupCookieName(loaded.campaign.id))
    );
    const signup = await findSignup(db, loaded.campaign.id, {
      signupId: cookieId,
      email: ctx.user?.email ?? null,
    });
    return calendarFor(loaded, signup, new Date(), ENV.cookieSecret);
  }),

  /** Public: email signup on the landing page. */
  signup: publicProcedure
    .input(
      slugInput
        .extend({
          email: z.string().email().max(320),
          firstName: z.string().max(120).optional(),
          eventSourceUrl: z.string().max(1000).optional(),
          companyWebsite: z.string().max(300).optional(),
          formStartedAt: z.number().optional(),
        })
        .merge(metaTrackingInputSchema)
    )
    .mutation(async ({ ctx, input }) => {
      const limit = rateLimit(`campaign-signup:${getClientIp(ctx.req)}`, 10, 10 * 60 * 1000);
      if (!limit.allowed) {
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Too many tries. Please wait a few minutes." });
      }
      if (!isCampaignSlug(input.slug)) throw new TRPCError({ code: "NOT_FOUND" });
      const db = await requireDb();
      const loaded = await loadCampaignBySlug(db, input.slug);
      if (!loaded || !loaded.campaign.isActive) throw new TRPCError({ code: "NOT_FOUND", message: "This calendar isn't open." });
      if (
        enforcePublicFormGuard({
          req: ctx.req,
          bucket: "campaign-signup-spam",
          spam: {
            honeypot: input.companyWebsite,
            formStartedAt: input.formStartedAt,
            name: input.firstName,
            email: input.email,
          },
        }) === "drop"
      ) {
        return { isNew: false, calendar: calendarFor(loaded, null, new Date(), ENV.cookieSecret) };
      }

      const { signup, isNew } = await upsertSignup(db, loaded.campaign.id, {
        email: input.email,
        firstName: input.firstName,
        source: "web",
        userId: ctx.user?.id ?? null,
      });
      await joinNewsletterList(db, { email: signup.email, firstName: signup.firstName, campaignSlug: loaded.campaign.slug });

      const store = await cookies();
      store.set(signupCookieName(loaded.campaign.id), signSignupCookie(ENV.cookieSecret, loaded.campaign.id, signup.id), {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: SIGNUP_COOKIE_MAX_AGE,
      });

      if (isNew) {
        const { fireMetaPixelLead } = await import("../metaCapi");
        await fireMetaPixelLead({
          customerEmail: signup.email,
          customerName: signup.firstName ?? undefined,
          contentName: loaded.campaign.title,
          eventSourceUrl: input.eventSourceUrl ?? absoluteUrl(`/${loaded.campaign.slug}`),
          eventId: input.eventId,
          req: ctx.req,
          fbc: input.fbc,
          fbp: input.fbp,
        });

        // Welcome email, once per person. A failed send never blocks the signup.
        try {
          const [{ sendMarketingEmail }, { getCampaignWelcomeEmail, campaignWelcomeReasonLine }] = await Promise.all([
            import("../emailMarketing"),
            import("../emails/campaignWelcome"),
          ]);
          const welcome = getCampaignWelcomeEmail({ firstName: signup.firstName, campaign: loaded.campaign, days: loaded.days });
          const sent = await sendMarketingEmail({
            to: signup.email,
            toName: signup.firstName ?? undefined,
            subject: welcome.subject,
            htmlBody: welcome.html,
            textBody: welcome.text,
            reasonLine: campaignWelcomeReasonLine(loaded.campaign.title),
            tags: [
              { name: "campaign", value: loaded.campaign.slug.replace(/[^A-Za-z0-9_-]/g, "_") },
              { name: "email", value: "welcome" },
            ],
          });
          if (!sent.ok && !sent.skipped) console.error("[Campaign] welcome email failed:", sent.error);
        } catch (err) {
          console.error("[Campaign] welcome email error:", err);
        }
      }

      return { isNew, calendar: calendarFor(loaded, signup, new Date(), ENV.cookieSecret) };
    }),

  /**
   * iOS app: the campaign to show right now (countdown before Day 1, a week of
   * afterglow after the last day), or null. Signed-in people skip the email
   * step and are recorded as a signup with source "app".
   */
  getActiveForApp: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    const now = new Date();
    const rows = await db.select().from(seasonalCampaigns).where(eq(seasonalCampaigns.isActive, true)).orderBy(asc(seasonalCampaigns.startDate));
    for (const row of rows) {
      const loaded = await loadCampaignById(db, row.id);
      if (!loaded || !isInAppWindow(loaded.campaign, loaded.days, now)) continue;
      let signup = await findSignup(db, row.id, { userId: null, email: ctx.user.email });
      if (signup && !signup.userId) {
        // Same email as a website signup: link that signup to this app account.
        await db.update(seasonalCampaignSignups).set({ userId: ctx.user.id }).where(eq(seasonalCampaignSignups.id, signup.id));
        signup = { ...signup, userId: ctx.user.id };
      }
      if (!signup && ctx.user.email) {
        signup = (await upsertSignup(db, row.id, {
          email: ctx.user.email,
          firstName: ctx.user.name?.split(" ")[0] ?? null,
          source: "app",
          userId: ctx.user.id,
        })).signup;
        await joinNewsletterList(db, { email: signup.email, firstName: signup.firstName, campaignSlug: loaded.campaign.slug });
      }
      return calendarFor(loaded, signup, now, ENV.cookieSecret);
    }
    return null;
  }),

  // ── Admin ───────────────────────────────────────────────────────────────

  adminList: adminProcedure.query(async () => {
    const db = await requireDb();
    const rows = await db.select().from(seasonalCampaigns).orderBy(desc(seasonalCampaigns.startDate));
    const counts = await db
      .select({ campaignId: seasonalCampaignSignups.campaignId, n: sql<number>`count(*)` })
      .from(seasonalCampaignSignups)
      .groupBy(seasonalCampaignSignups.campaignId);
    const now = new Date();
    return Promise.all(
      rows.map(async (row) => {
        const loaded = await loadCampaignById(db, row.id);
        const summary = loaded ? summarizeCampaign(loaded.campaign, loaded.days, now) : null;
        return {
          ...row,
          status: summary?.status ?? "upcoming",
          dayCount: summary?.dayCount ?? 0,
          signupCount: Number(counts.find((c) => c.campaignId === row.id)?.n ?? 0),
        };
      })
    );
  }),

  adminGet: adminProcedure.input(z.object({ id: z.number().int().positive() })).query(async ({ input }) => {
    const db = await requireDb();
    const [campaign] = await db.select().from(seasonalCampaigns).where(eq(seasonalCampaigns.id, input.id)).limit(1);
    if (!campaign) throw new TRPCError({ code: "NOT_FOUND" });
    const days = await db
      .select()
      .from(seasonalCampaignDays)
      .where(eq(seasonalCampaignDays.campaignId, input.id))
      .orderBy(asc(seasonalCampaignDays.dayNumber), asc(seasonalCampaignDays.isBonus));
    return { campaign, days };
  }),

  adminSaveCampaign: adminProcedure.input(campaignInput).mutation(async ({ input }) => {
    const db = await requireDb();
    const { id, ...values } = input;
    const data = { ...values, subtitle: values.subtitle ?? null };
    try {
      if (id) {
        await db.update(seasonalCampaigns).set(data).where(eq(seasonalCampaigns.id, id));
        return { id };
      }
      await db.insert(seasonalCampaigns).values(data);
    } catch (err) {
      if (isDuplicate(err)) throw new TRPCError({ code: "CONFLICT", message: "Another campaign already uses that web address." });
      throw err;
    }
    const [row] = await db.select({ id: seasonalCampaigns.id }).from(seasonalCampaigns).where(eq(seasonalCampaigns.slug, input.slug)).limit(1);
    return { id: row!.id };
  }),

  adminSaveDay: adminProcedure.input(dayInput).mutation(async ({ input }) => {
    const db = await requireDb();
    const { id, ...rest } = input;
    const values = {
      ...rest,
      teaser: rest.teaser?.trim() || null,
      description: rest.description ?? null,
      giftUrl: rest.giftUrl?.trim() || null,
      recipeBody: rest.recipeBody ?? null,
      imageUrl: rest.imageUrl?.trim() || null,
      pushMessage: rest.pushMessage === undefined ? undefined : rest.pushMessage?.trim() || null,
    };
    try {
      if (id) {
        await db.update(seasonalCampaignDays).set(values).where(eq(seasonalCampaignDays.id, id));
        return { id };
      }
      await db.insert(seasonalCampaignDays).values(values);
    } catch (err) {
      if (isDuplicate(err)) {
        throw new TRPCError({ code: "CONFLICT", message: `Day ${input.dayNumber} already exists${input.isBonus ? " as a bonus" : ""}.` });
      }
      throw err;
    }
    const [row] = await db
      .select({ id: seasonalCampaignDays.id })
      .from(seasonalCampaignDays)
      .where(
        and(
          eq(seasonalCampaignDays.campaignId, input.campaignId),
          eq(seasonalCampaignDays.dayNumber, input.dayNumber),
          eq(seasonalCampaignDays.isBonus, input.isBonus)
        )
      )
      .limit(1);
    return { id: row!.id };
  }),

  adminDeleteDay: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ input }) => {
    const db = await requireDb();
    await db.delete(seasonalCampaignDays).where(eq(seasonalCampaignDays.id, input.id));
    return { success: true };
  }),

  /** Gift files go to the PRIVATE bucket so they can't be opened before their day. */
  adminUploadGift: adminProcedure.input(uploadInput).mutation(async ({ input }) => {
    const buffer = Buffer.from(input.base64Data, "base64");
    if (buffer.length > 25 * 1024 * 1024) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "Files must be under 25 MB." });
    }
    const { privateStoragePut } = await import("../storage");
    const key = `campaign-gifts/${input.campaignId}/${randomSuffix()}.${safeExt(input.fileName, "pdf")}`;
    const saved = await privateStoragePut(key, buffer, input.mimeType);
    if (!saved) {
      throw new TRPCError({
        code: "PRECONDITION_FAILED",
        message: "Private file storage isn't set up on the server, so gift files can't be uploaded yet. Paste a link instead.",
      });
    }
    return { giftUrl: `private:${saved.key}` };
  }),

  /** Door/day images are decorative, so they use the normal public image bucket. */
  adminUploadImage: adminProcedure.input(uploadInput).mutation(async ({ input }) => {
    if (!input.mimeType.startsWith("image/")) throw new TRPCError({ code: "BAD_REQUEST", message: "Only images are allowed." });
    const buffer = Buffer.from(input.base64Data, "base64");
    if (buffer.length > 5 * 1024 * 1024) throw new TRPCError({ code: "BAD_REQUEST", message: "Image must be under 5 MB." });
    const { storagePut } = await import("../storage");
    const { url } = await storagePut(`campaign-images/${input.campaignId}/${randomSuffix()}.${safeExt(input.fileName, "jpg")}`, buffer, input.mimeType);
    return { url };
  }),

  /** See the calendar exactly as a signed-up visitor would at any date and time (campaign timezone). */
  adminPreview: adminProcedure
    .input(z.object({ id: z.number().int().positive(), date: dateStr, time: z.string().regex(/^\d{2}:\d{2}$/).default("12:00") }))
    .query(async ({ input }) => {
      const db = await requireDb();
      const loaded = await loadCampaignById(db, input.id);
      if (!loaded) throw new TRPCError({ code: "NOT_FOUND" });
      const [h, m] = input.time.split(":").map(Number);
      const asOf = new Date(zonedMidnightUtc(input.date, loaded.campaign.timezone).getTime() + (h * 60 + m) * 60_000);
      return {
        asOf: asOf.toISOString(),
        campaign: summarizeCampaign(loaded.campaign, loaded.days, asOf),
        signedUp: true,
        firstName: null,
        days: buildDayViews(loaded.campaign, loaded.days, {
          now: asOf,
          signedUp: true,
          // signupId 0 = admin-only link; still expires like any other.
          privateGiftLink: (day) => signGiftLink(ENV.cookieSecret, day.id, 0, new Date(), giftFileName(day)),
        }),
      };
    }),

  /** Sends that day's app push to the admin's own phone, so Lee Anne can see the wording. */
  adminSendTestPush: adminProcedure
    .input(z.object({ campaignId: z.number().int().positive(), dayNumber: z.number().int().min(1).max(60) }))
    .mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      const loaded = await loadCampaignById(db, input.campaignId);
      if (!loaded) throw new TRPCError({ code: "NOT_FOUND" });
      const day = loaded.days.find((d) => !d.isBonus && d.dayNumber === input.dayNumber);
      if (!day) throw new TRPCError({ code: "NOT_FOUND", message: `There is no Day ${input.dayNumber}.` });
      const text = defaultPushText(loaded.campaign, day, campaignDayCount(loaded.days));
      const push = {
        dayNumber: day.dayNumber,
        title: text.title,
        body: day.pushMessage?.trim() || text.body,
        path: campaignDayPath(loaded.campaign.slug, day.dayNumber),
      };
      const result = await sendCampaignTestPush(ctx.user.id, push);
      return { ...result, title: push.title, body: push.body };
    }),

  adminSignups: adminProcedure.input(z.object({ id: z.number().int().positive() })).query(async ({ input }) => {
    const db = await requireDb();
    return db
      .select()
      .from(seasonalCampaignSignups)
      .where(eq(seasonalCampaignSignups.campaignId, input.id))
      .orderBy(desc(seasonalCampaignSignups.createdAt));
  }),
});
