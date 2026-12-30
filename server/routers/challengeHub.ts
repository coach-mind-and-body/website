import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { adminProcedure, protectedProcedure, router } from "../_core/trpc";
import { parseScorecard } from "@shared/bellyReset";
import { storagePut } from "../storage";
import { enrollRampUp } from "../bellyReset";
import {
  addComment,
  adminFeed,
  announceGiveaway,
  checkOffGroupDay,
  createPost,
  getHubSettings,
  getHubState,
  joinGroup,
  listDayContent,
  listFeed,
  listPushJobs,
  moderatePost,
  participationForDay,
  reportPost,
  saveDayContent,
  saveGroup,
  saveHubDaily3,
  saveHubScorecard,
  saveHubSettings,
  savePushJob,
  toggleLike,
} from "../challengeHub";
import { previewRecipientCount, processChallengeHubPushes, sendPushJobNow } from "../challengeHubPush";
import { drawGiveawayWinner, listGiveawayDraws } from "../bellyReset";

const scorecardSchema = z.object({
  energy: z.number(),
  sleep: z.number(),
  cravings: z.number(),
  bloating: z.number(),
  mood: z.number(),
});

function requireEmail(email: string | null | undefined) {
  if (!email) throw new TRPCError({ code: "BAD_REQUEST", message: "Sign in with the email you used when you joined." });
  return email;
}

export const challengeHubRouter = router({
  state: protectedProcedure.query(async ({ ctx }) =>
    getHubState({
      email: ctx.user.email,
      userId: ctx.user.id,
      name: ctx.user.name,
      isAdmin: ctx.user.role === "admin",
    })
  ),

  createChallengeCheckout: protectedProcedure.mutation(async ({ ctx }) => {
    const email = requireEmail(ctx.user.email);
    const origin = (ctx.req.headers.get("origin") as string) || "https://mindandbodyresetcoach.com";
    try {
      const { startChallengeCheckout } = await import("../challengeHub");
      return await startChallengeCheckout({
        email,
        firstName: ctx.user.name || "Friend",
        userId: ctx.user.id,
        origin,
      });
    } catch (err) {
      throw new TRPCError({
        code: "PRECONDITION_FAILED",
        message: err instanceof Error ? err.message : "Checkout is taking a short pause. Please try again in a little while.",
      });
    }
  }),

  createProgramCheckout: protectedProcedure.mutation(async ({ ctx }) => {
    const email = requireEmail(ctx.user.email);
    const origin = (ctx.req.headers.get("origin") as string) || "https://mindandbodyresetcoach.com";
    try {
      const { startProgramCheckout } = await import("../challengeHub");
      return await startProgramCheckout({
        email,
        firstName: ctx.user.name || "Friend",
        userId: ctx.user.id,
        origin,
      });
    } catch (err) {
      throw new TRPCError({
        code: "PRECONDITION_FAILED",
        message: err instanceof Error ? err.message : "Checkout is taking a short pause. Please try again in a little while.",
      });
    }
  }),

  joinRamp: protectedProcedure.mutation(async ({ ctx }) => {
    const email = requireEmail(ctx.user.email);
    await enrollRampUp({
      email,
      firstName: ctx.user.name,
      source: "free",
      startImmediately: true,
    });
    return getHubState({ email, userId: ctx.user.id, name: ctx.user.name, isAdmin: ctx.user.role === "admin" });
  }),

  saveDaily3: protectedProcedure
    .input(z.object({ dayNumber: z.number().int().min(1).max(5), key: z.enum(["fuel", "move", "reset"]), value: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await saveHubDaily3({ email: requireEmail(ctx.user.email), ...input });
      } catch (err) {
        throw new TRPCError({ code: "BAD_REQUEST", message: err instanceof Error ? err.message : "We couldn’t save that just yet. Try again in a moment." });
      }
    }),

  saveScorecard: protectedProcedure
    .input(z.object({ which: z.enum(["scoreDay0", "scoreDay1", "scoreDay5"]), score: scorecardSchema }))
    .mutation(async ({ ctx, input }) => {
      const score = parseScorecard(input.score);
      if (!score) throw new TRPCError({ code: "BAD_REQUEST", message: "Scorecard is incomplete" });
      return saveHubScorecard({ email: requireEmail(ctx.user.email), which: input.which, score });
    }),

  joinGroup: protectedProcedure
    .input(z.object({ groupId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => joinGroup({ groupId: input.groupId, email: requireEmail(ctx.user.email), userId: ctx.user.id })),

  checkOff: protectedProcedure
    .input(z.object({ groupId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await checkOffGroupDay({ groupId: input.groupId, email: requireEmail(ctx.user.email) });
      } catch (err) {
        throw new TRPCError({ code: "BAD_REQUEST", message: err instanceof Error ? err.message : "We couldn’t mark today just yet. Try again in a moment." });
      }
    }),

  feed: protectedProcedure
    .input(z.object({ groupId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      try {
        return await listFeed({
          groupId: input.groupId,
          email: requireEmail(ctx.user.email),
          userId: ctx.user.id,
          isAdmin: ctx.user.role === "admin",
        });
      } catch (err) {
        throw new TRPCError({ code: "FORBIDDEN", message: err instanceof Error ? err.message : "Join this group to see what everyone is sharing." });
      }
    }),

  post: protectedProcedure
    .input(z.object({ groupId: z.number().int().positive(), body: z.string().min(1).max(2000), photoUrl: z.string().max(1000).optional() }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await createPost({
          groupId: input.groupId,
          userId: ctx.user.id,
          email: requireEmail(ctx.user.email),
          name: ctx.user.name,
          body: input.body,
          photoUrl: input.photoUrl,
          isAdmin: ctx.user.role === "admin",
        });
      } catch (err) {
        throw new TRPCError({ code: "BAD_REQUEST", message: err instanceof Error ? err.message : "We couldn’t share that just yet. Try again in a moment." });
      }
    }),

  like: protectedProcedure
    .input(z.object({ postId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) =>
      toggleLike({
        postId: input.postId,
        userId: ctx.user.id,
        email: requireEmail(ctx.user.email),
        isAdmin: ctx.user.role === "admin",
      })
    ),

  comment: protectedProcedure
    .input(z.object({ postId: z.number().int().positive(), body: z.string().min(1).max(2000) }))
    .mutation(async ({ ctx, input }) =>
      addComment({
        postId: input.postId,
        userId: ctx.user.id,
        email: requireEmail(ctx.user.email),
        name: ctx.user.name,
        body: input.body,
        isAdmin: ctx.user.role === "admin",
      })
    ),

  report: protectedProcedure
    .input(z.object({ postId: z.number().int().positive(), reason: z.string().min(1).max(280) }))
    .mutation(async ({ ctx, input }) =>
      reportPost({
        postId: input.postId,
        userId: ctx.user.id,
        email: requireEmail(ctx.user.email),
        reason: input.reason,
        isAdmin: ctx.user.role === "admin",
      })
    ),

  uploadPhoto: protectedProcedure
    .input(z.object({ mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]), base64Data: z.string().min(20) }))
    .mutation(async ({ ctx, input }) => {
      const raw = input.base64Data.replace(/^data:image\/\w+;base64,/, "");
      const buffer = Buffer.from(raw, "base64");
      if (!buffer.length) throw new TRPCError({ code: "BAD_REQUEST", message: "That photo didn’t come through. Try another one." });
      if (buffer.length > 6 * 1024 * 1024) throw new TRPCError({ code: "BAD_REQUEST", message: "That photo is a little large. Try a smaller one." });
      const ext = input.mimeType === "image/png" ? "png" : input.mimeType === "image/webp" ? "webp" : "jpg";
      const { url } = await storagePut(`challenge-feed/${ctx.user.id}/${Date.now()}.${ext}`, buffer, input.mimeType);
      return { url };
    }),

  adminOverview: adminProcedure.query(async () => ({
    settings: await getHubSettings(),
    days: await listDayContent(),
    feed: await adminFeed(),
    jobs: await listPushJobs(),
    draws: await listGiveawayDraws(),
  })),

  adminSaveSettings: adminProcedure
    .input(
      z.object({
        facebookGroupUrl: z.string().max(500).nullable().optional(),
        dailyReminderEnabled: z.boolean().optional(),
        dailyReminderTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
        liveEventEnabled: z.boolean().optional(),
        coachPostEnabled: z.boolean().optional(),
        scheduledPushEnabled: z.boolean().optional(),
      })
    )
    .mutation(async ({ input }) => saveHubSettings(input)),

  adminSaveDay: adminProcedure
    .input(
      z.object({
        dayNumber: z.number().int().min(1).max(5),
        myth: z.string().min(1).max(255),
        truth: z.string().min(1).max(255),
        practice: z.string().min(1).max(255),
        fuel: z.string().min(1),
        move: z.string().min(1),
        reset: z.string().min(1),
        videoUrl: z.string().max(1000),
        action: z.string().min(1),
        liveTime: z.string().max(120),
        liveUrl: z.string().max(1000),
      })
    )
    .mutation(async ({ input }) => saveDayContent(input)),

  adminSaveGroup: adminProcedure
    .input(
      z.object({
        id: z.number().int().positive().optional(),
        title: z.string().min(1).max(160),
        kind: z.enum(["ramp", "challenge", "fast", "custom"]),
        description: z.string().max(2000).optional(),
        startDate: z.string().optional(),
        endDate: z.string().optional(),
        dailyGoal: z.string().max(255).optional(),
        joinOpen: z.boolean().optional(),
      })
    )
    .mutation(async ({ input }) => saveGroup(input)),

  adminModerate: adminProcedure
    .input(z.object({ postId: z.number().int().positive(), action: z.enum(["pin", "unpin", "hide", "unhide", "delete"]) }))
    .mutation(async ({ input }) => moderatePost(input)),

  adminParticipation: adminProcedure
    .input(z.object({ dayDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }))
    .query(async ({ input }) => participationForDay(input.dayDate)),

  adminDraw: adminProcedure
    .input(z.object({ dayDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }))
    .mutation(async ({ input }) => drawGiveawayWinner(input.dayDate)),

  adminAnnounce: adminProcedure
    .input(z.object({ drawId: z.number().int().positive() }))
    .mutation(async ({ input }) => announceGiveaway(input.drawId)),

  adminPreviewPush: adminProcedure
    .input(z.object({ audience: z.enum(["challenge", "ramp", "group"]), groupId: z.number().int().positive().optional() }))
    .query(async ({ input }) => previewRecipientCount(input.audience, input.groupId)),

  adminSavePush: adminProcedure
    .input(
      z.object({
        title: z.string().min(1).max(160),
        body: z.string().min(1).max(280),
        audience: z.enum(["challenge", "ramp", "group"]),
        groupId: z.number().int().positive().optional(),
        sendAt: z.string().optional(),
        status: z.enum(["draft", "scheduled"]),
      })
    )
    .mutation(async ({ input }) =>
      savePushJob({
        title: input.title,
        body: input.body,
        audience: input.audience,
        groupId: input.groupId,
        sendAt: input.sendAt ? new Date(input.sendAt) : null,
        status: input.status,
      })
    ),

  adminSendPushNow: adminProcedure
    .input(z.object({ jobId: z.number().int().positive() }))
    .mutation(async ({ input }) => sendPushJobNow(input.jobId)),

  adminProcessDuePushes: adminProcedure.mutation(async () => processChallengeHubPushes()),
});
