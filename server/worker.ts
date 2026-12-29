import "dotenv/config";
import { startCallFollowUpPoller } from "./callFollowUpPoller";
import { startLmsPoller } from "./lmsPoller";
import { startYoutubePoller } from "./youtubePoller";
import { startSequencePoller } from "./sequencePoller";
import { startBellyResetPoller } from "./bellyResetPoller";
import { startHabitReminderPoller } from "./habitReminderPoller";
import { processChallengeHubPushes } from "./challengeHubPush";
import { startCoachReplyEmailPoller } from "./coachMessageNotify";
import { startDay42ReviewPoller } from "./day42ReviewPoller";
import { processScheduledCampaigns } from "./crm/campaignJob";
import { processSendingNewsletters } from "./newsletterJob";

console.log("Starting background worker pollers...");

// Start the Google Calendar polling service for automated follow-up emails
startCallFollowUpPoller();

// Start the LMS reminder polling service
startLmsPoller();

// Start the YouTube Podcast broadcast polling service
startYoutubePoller();

// Process nurture email sequences (snack hack, reclaim, FPU)
startSequencePoller();
startBellyResetPoller();

// Daily habit push reminders (~8:00 PM America/Denver)
startHabitReminderPoller();

// Challenge hub pushes stay off until admin enables them. Boot does not send.
setInterval(() => {
  processChallengeHubPushes().catch((err) =>
    console.error("[Challenge Hub Push] Error:", err)
  );
}, 60_000);

// Email a client if Lee Anne's in-app reply is still unread after ~10 minutes.
startCoachReplyEmailPoller();

// Day-42 post-RECLAIM review emails (admin toggle defaults off)
startDay42ReviewPoller();

// Process scheduled CRM SMS campaigns every 60 seconds
processScheduledCampaigns().catch((err) =>
  console.error("[Campaign Job] Error on initial run:", err)
);
setInterval(() => {
  processScheduledCampaigns().catch((err) =>
    console.error("[Campaign Job] Error on interval run:", err)
  );
}, 60_000);

// Process admin email newsletters (status=sending) every 30 seconds
processSendingNewsletters().catch((err) =>
  console.error("[Newsletter Job] Error on initial run:", err)
);
setInterval(() => {
  processSendingNewsletters().catch((err) =>
    console.error("[Newsletter Job] Error on interval run:", err)
  );
}, 30_000);

// Keep the process running
process.on("SIGTERM", () => {
  console.log("Worker process terminating...");
  process.exit(0);
});

process.on("SIGINT", () => {
  console.log("Worker process interrupted...");
  process.exit(0);
});
