export type WorkoutChapter = {
  startTime: number;
  endTime: number;
  title: string;
  description?: string;
};

export const CAST_WORKOUT_NAMESPACE = "urn:x-cast:com.mindandbodyreset.workout";
export const DEFAULT_CAST_RECEIVER_APP_ID = "CC1AD845";

export const DEMO_WORKOUT_CHAPTERS: WorkoutChapter[] = [
  { startTime: 0, endTime: 40, title: "Arrive and breathe" },
  { startTime: 40, endTime: 100, title: "Shoulder rolls" },
  { startTime: 100, endTime: 170, title: "Supported squat" },
  { startTime: 170, endTime: 230, title: "Standing march" },
  { startTime: 230, endTime: 280, title: "Cool down stretch" },
];

export function parseWorkoutChapters(raw: string | null | undefined): WorkoutChapter[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as WorkoutChapter[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (row) =>
          row &&
          typeof row.title === "string" &&
          Number.isFinite(row.startTime) &&
          Number.isFinite(row.endTime)
      )
      .sort((a, b) => a.startTime - b.startTime);
  } catch {
    return [];
  }
}

export function chapterAtTime(chapters: WorkoutChapter[], seconds: number): WorkoutChapter | null {
  if (!Number.isFinite(seconds) || chapters.length === 0) return null;
  return chapters.find((chapter) => seconds >= chapter.startTime && seconds < chapter.endTime) ?? null;
}

export function chapterCountdownSeconds(chapter: WorkoutChapter | null, seconds: number): number {
  if (!chapter || !Number.isFinite(seconds)) return 0;
  return Math.max(0, Math.ceil(chapter.endTime - seconds));
}

/** Single-line m:ss clock for chapter timers. */
export function formatChapterCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function castReceiverAppId(raw?: string | null): string {
  const trimmed = (raw ?? "").trim();
  return trimmed || DEFAULT_CAST_RECEIVER_APP_ID;
}
