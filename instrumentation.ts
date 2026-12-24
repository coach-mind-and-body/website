export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startSequencePoller } = await import("./server/sequencePoller");
    startSequencePoller();

    const { startBellyResetPoller } = await import("./server/bellyResetPoller");
    startBellyResetPoller();

    // Daily habit push reminders (~8pm America/Denver) even if the separate
    // worker process isn't running. Durable once-per-day lock prevents doubles.
    const { startHabitReminderPoller } = await import("./server/habitReminderPoller");
    startHabitReminderPoller();

    const { startPairsReminderPoller } = await import("./server/pairsReminderPoller");
    startPairsReminderPoller();

    // Lightweight calendar sync so discovery bookings land in CRM even if the
    // separate worker process isn't running (webhook + this poll both call the same path).
    const { syncRecentCalendarEvents } = await import("./server/googleCalendar");
    const runSync = () =>
      syncRecentCalendarEvents().catch((err) =>
        console.error("[Instrumentation] Calendar sync error:", err)
      );
    runSync();
    setInterval(runSync, 10 * 60 * 1000); // every 10 minutes

    // Scheduled admin newsletters. Production Docker only runs `next start`,
    // not `pnpm worker` — so due sends would sit as "scheduled" forever without this.
    const { processSendingNewsletters } = await import("./server/newsletterJob");
    const runNewsletters = () =>
      processSendingNewsletters().catch((err) =>
        console.error("[Instrumentation] Newsletter job error:", err)
      );
    runNewsletters();
    setInterval(runNewsletters, 30_000);

    // Scheduled blog posts and the episode pages tied to them.
    // Production only runs `next start`, so this has to live here.
    const { publishDueScheduledContent } = await import("./server/publishScheduled");
    const runScheduled = () =>
      publishDueScheduledContent().catch((err) =>
        console.error("[Instrumentation] Scheduled publish error:", err)
      );
    runScheduled();
    setInterval(runScheduled, 60_000);

    // Unread coach-reply emails, about 10 minutes after the in-app message.
    const { startCoachReplyEmailPoller } = await import("./server/coachMessageNotify");
    startCoachReplyEmailPoller();

    // Seasonal gift campaigns: one app push each gift day at 7 AM in the campaign's time zone.
    const { startCampaignPushPoller } = await import("./server/campaignPush");
    startCampaignPushPoller();

    // Day-42 post-RECLAIM review emails. Admin toggle defaults off.
    const { startDay42ReviewPoller } = await import("./server/day42ReviewPoller");
    startDay42ReviewPoller();

    // Gift calendar signups on the newsletter list. New signups are added as
    // they sign up; this catches anyone from before that, once per boot.
    void (async () => {
      try {
        const { getDb } = await import("./server/db");
        const db = await getDb();
        if (!db) return;
        const { syncGiftCalendarSignupsToNewsletter } = await import("./server/newsletterAudience");
        const result = await syncGiftCalendarSignupsToNewsletter(db);
        console.log("[Instrumentation] Gift calendar signups on newsletter list:", result);
      } catch (err) {
        console.error("[Instrumentation] Gift calendar newsletter sync error:", err);
      }
    })();
  }
}
