/** Pure live-workout helpers mirrored from apps/HabitTracker/Shared/LiveWorkoutLogic.swift. */

export type EffortZone = "easy" | "steady" | "strong";

export type LiveWorkoutPhase =
  | "idle"
  | "starting"
  | "running"
  | "paused"
  | "ending"
  | "ended"
  | "disconnected"
  | "recovering";

export type LiveWorkoutEvent =
  | "start"
  | "mirrored"
  | "pause"
  | "resume"
  | "end"
  | "saved"
  | "disconnect"
  | "reconnect"
  | "recover"
  | "reset";

export const EASY_UPPER_RATIO = 0.6;
export const STEADY_UPPER_RATIO = 0.75;
export const DEDUPE_MINUTES = 2;
export const LIVE_WATCH_STATS_ENABLED_KEY = "liveWatchStatsEnabled";
export const LIVE_WATCH_STATS_DEFAULT = true;
export const WATCH_NOT_CONNECTED_NOTE = "Apple Watch not connected";

/** Missing stored value means live Watch stats are on. */
export function liveWatchStatsEnabled(stored: boolean | null | undefined): boolean {
  if (stored == null) return LIVE_WATCH_STATS_DEFAULT;
  return stored;
}

export function shouldAttemptWatchStart(settingOn: boolean, watchPaired: boolean): boolean {
  return settingOn && watchPaired;
}

export function shouldFallbackToPhone(watchAttempted: boolean, watchStarted: boolean): boolean {
  return watchAttempted && !watchStarted;
}

/** Subtle note only when a paired Watch could not join. Unpaired phones stay quiet. */
export function watchFallbackNote(watchPaired: boolean, watchStarted: boolean): string | null {
  if (watchPaired && !watchStarted) return WATCH_NOT_CONNECTED_NOTE;
  return null;
}

export function formatElapsed(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${minutes}:${String(secs).padStart(2, "0")}`;
}

export function ageYears(birth: Date, now: Date = new Date()): number | null {
  let years = now.getFullYear() - birth.getFullYear();
  const monthDelta = now.getMonth() - birth.getMonth();
  if (monthDelta < 0 || (monthDelta === 0 && now.getDate() < birth.getDate())) {
    years -= 1;
  }
  if (years < 10 || years > 100) return null;
  return years;
}

export function effortZone(
  heartRate: number | null | undefined,
  birth: Date | null | undefined,
  now: Date = new Date(),
): EffortZone | null {
  if (heartRate == null || heartRate <= 0 || birth == null) return null;
  const age = ageYears(birth, now);
  if (age == null) return null;
  const maxHR = 220 - age;
  if (maxHR <= 0) return null;
  const ratio = heartRate / maxHR;
  if (ratio < EASY_UPPER_RATIO) return "easy";
  if (ratio < STEADY_UPPER_RATIO) return "steady";
  return "strong";
}

export function shouldSkipPhoneHealthSave(opts: {
  savedByWatch: boolean;
  existingDurationsMinutes: number[];
  minutes: number;
}): boolean {
  if (opts.savedByWatch) return true;
  return opts.existingDurationsMinutes.some(
    (duration) => Math.abs(duration - opts.minutes) <= DEDUPE_MINUTES,
  );
}

export function reduceLiveWorkout(
  phase: LiveWorkoutPhase,
  event: LiveWorkoutEvent,
): LiveWorkoutPhase {
  if (event === "reset") return "idle";
  if ((phase === "idle" || phase === "ended") && event === "start") return "starting";
  if (
    (phase === "starting" || phase === "recovering") && event === "mirrored"
  ) {
    return "running";
  }
  if (phase === "disconnected" && event === "reconnect") return "running";
  if ((phase === "running" || phase === "disconnected") && event === "pause") return "paused";
  if (phase === "paused" && event === "resume") return "running";
  if (
    (phase === "running" || phase === "paused" || phase === "disconnected" || phase === "starting") &&
    event === "end"
  ) {
    return "ending";
  }
  if (
    (phase === "ending" || phase === "running" || phase === "paused" || phase === "disconnected") &&
    event === "saved"
  ) {
    return "ended";
  }
  if (
    (phase === "running" || phase === "paused" || phase === "starting") &&
    event === "disconnect"
  ) {
    return "disconnected";
  }
  if ((phase === "idle" || phase === "ended" || phase === "disconnected") && event === "recover") {
    return "recovering";
  }
  if (phase === "recovering" && event === "pause") return "paused";
  if (phase === "recovering" && (event === "resume" || event === "mirrored")) return "running";
  return phase;
}
