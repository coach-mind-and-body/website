import { COOKIE_NAME } from "@shared/const";
import { cookies } from "next/headers";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { paymentRouter } from "./routers/payment";
import { blogRouter } from "./routers/blog";
import { leadsRouter } from "./routers/leads";
import { enrollmentRouter } from "./routers/enrollment";
import { clientFilesRouter } from "./routers/clientFiles";
import { googleCalendarRouter } from "./routers/googleCalendarRouter";
import { settingsRouter } from "./routers/settings";
import { fpuRouter } from "./routers/fpu";
import { pageEditorRouter } from "./routers/pageEditor";
import { podcastRouter } from "./routers/podcast";
import { seoOptimizerRouter } from "./routers/seoOptimizer";
import { reclaimHubRouter } from "./routers/reclaimHub";
import { leadgenRouter } from "./routers/leadgen";
import { cronRouter } from "./routers/cron";
import { habitRouter } from "./routers/habit";
import { pushRouter } from "./routers/push";
import { challengesRouter } from "./routers/challenges";
import { appUpdatesRouter } from "./routers/appUpdates";
import { messagingRouter } from "./routers/messaging";
import { crmAutomationsRouter } from "./routers/crmAutomations";
import { templatesRouter } from "./routers/templates";
import { aiTrainingRouter } from "./routers/aiTraining";
import { pushNotificationsRouter } from "./routers/pushNotifications";
import { caloriesRouter } from "./routers/calories";
import { fitnessRouter } from "./routers/fitness";
import { newsletterRouter } from "./routers/newsletter";
import { foodRouter } from "./routers/food";
import { coachRouter } from "./routers/coach";
import { sprintRouter } from "./routers/sprint";
import { clientIntakeRouter } from "./routers/clientIntake";
import { formsRouter } from "./routers/forms";
import { programIntakeRouter } from "./routers/programIntake";
import { notificationActionsRouter } from "./routers/notificationActions";
import { seasonalCampaignsRouter } from "./routers/campaigns";
import { membershipRouter } from "./routers/membership";
import { bellyResetRouter } from "./routers/bellyReset";
import { challengeHubRouter } from "./routers/challengeHub";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(async ({ ctx }) => {
      const user = ctx.user;
      if (!user) return null;
      const { isAdminEmail } = await import("../shared/adminEmails");
      if (isAdminEmail(user.email) && user.role !== "admin") {
        const { getDb } = await import("./db");
        const { users } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        const db = await getDb();
        if (db) {
          await db.update(users).set({ role: "admin" }).where(eq(users.id, user.id));
        }
        return { ...user, role: "admin" };
      }
      return user;
    }),
    logout: publicProcedure.mutation(async ({ ctx }) => {
      const cookieStore = await cookies();
      cookieStore.delete(COOKIE_NAME);
      return { success: true } as const;
    }),
    deleteAccount: protectedProcedure.mutation(async ({ ctx }) => {
      const { TRPCError } = await import("@trpc/server");
      if (ctx.user.role === "admin") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Admin accounts cannot be deleted in the app." });
      }
      const { getDb } = await import("./db");
      const schema = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable." });
      const uid = ctx.user.id;
      const enrolled = await db
        .select({ id: schema.userChallenges.id })
        .from(schema.userChallenges)
        .where(eq(schema.userChallenges.userId, uid));
      for (const row of enrolled) {
        await db.delete(schema.userChallengeLogs).where(eq(schema.userChallengeLogs.userChallengeId, row.id));
        await db.delete(schema.userChallengeJournals).where(eq(schema.userChallengeJournals.userChallengeId, row.id));
      }
      await db.delete(schema.userHabitLogs).where(eq(schema.userHabitLogs.userId, uid));
      await db.delete(schema.userHabits).where(eq(schema.userHabits.userId, uid));
      await db.delete(schema.userDailyNotes).where(eq(schema.userDailyNotes.userId, uid));
      await db.delete(schema.calorieLogs).where(eq(schema.calorieLogs.userId, uid));
      await db.delete(schema.fastingLogs).where(eq(schema.fastingLogs.userId, uid));
      await db.delete(schema.fitnessLogs).where(eq(schema.fitnessLogs.userId, uid));
      await db.delete(schema.userVictoryLists).where(eq(schema.userVictoryLists.userId, uid));
      await db.delete(schema.userChallenges).where(eq(schema.userChallenges.userId, uid));
      await db.delete(schema.users).where(eq(schema.users.id, uid));
      const cookieStore = await cookies();
      cookieStore.delete(COOKIE_NAME);
      return { success: true } as const;
    }),
  }),
  payment: paymentRouter,
  blog: blogRouter,
  leads: leadsRouter,
  enrollment: enrollmentRouter,
  clientFiles: clientFilesRouter,
  googleCalendar: googleCalendarRouter,
  settings: settingsRouter,
  fpu: fpuRouter,
  pageEditor: pageEditorRouter,
  podcast: podcastRouter,
  seoOptimizer: seoOptimizerRouter,
  reclaimHub: reclaimHubRouter,
  leadgen: leadgenRouter,
  cron: cronRouter,
  habit: habitRouter,
  push: pushRouter,
  challenges: challengesRouter,
  appUpdates: appUpdatesRouter,
  messaging: messagingRouter,
  crmAutomations: crmAutomationsRouter,
  templates: templatesRouter,
  aiTraining: aiTrainingRouter,
  pushNotifications: pushNotificationsRouter,
  calories: caloriesRouter,
  fitness: fitnessRouter,
  newsletter: newsletterRouter,
  food: foodRouter,
  coach: coachRouter,
  sprint: sprintRouter,
  clientIntake: clientIntakeRouter,
  forms: formsRouter,
  programIntake: programIntakeRouter,
  notificationActions: notificationActionsRouter,
  seasonalCampaigns: seasonalCampaignsRouter,
  membership: membershipRouter,
  bellyReset: bellyResetRouter,
  challengeHub: challengeHubRouter,
});

export type AppRouter = typeof appRouter;
