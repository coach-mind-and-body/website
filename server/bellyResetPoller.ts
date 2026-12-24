import { processBellyResetEmails } from "./bellyReset";

const CHECK_INTERVAL_MS = 15 * 60 * 1000;

let started = false;

export function startBellyResetPoller() {
  if (started) return;
  started = true;

  console.log("[Belly Reset Poller] Checking challenge emails every 15 minutes...");

  processBellyResetEmails().catch((err) =>
    console.error("[Belly Reset Poller] Error on initial run:", err)
  );

  setInterval(() => {
    processBellyResetEmails().catch((err) =>
      console.error("[Belly Reset Poller] Error on interval run:", err)
    );
  }, CHECK_INTERVAL_MS);
}
