import { processDay42ReviewEmails } from "./day42ReviewJob";

const CHECK_INTERVAL_MS = 60 * 60 * 1000; // hourly

const globalForPoller = globalThis as typeof globalThis & {
  __day42ReviewPollerStarted?: boolean;
};

/** Hourly Day-42 graduation emails. No-ops while the admin toggle is off. */
export function startDay42ReviewPoller() {
  if (globalForPoller.__day42ReviewPollerStarted) {
    console.log("[Day-42 Poller] Already started in this process — skipping.");
    return;
  }
  globalForPoller.__day42ReviewPollerStarted = true;

  console.log("[Day-42 Poller] Starting (hourly). Default is off until admin enables it.");

  processDay42ReviewEmails().catch((err) =>
    console.error("[Day-42 Poller] Error on initial run:", err)
  );

  setInterval(() => {
    processDay42ReviewEmails().catch((err) =>
      console.error("[Day-42 Poller] Error on interval run:", err)
    );
  }, CHECK_INTERVAL_MS);
}
