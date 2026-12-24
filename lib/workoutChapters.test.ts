import { describe, expect, it } from "vitest";
import {
  chapterAtTime,
  chapterCountdownSeconds,
  DEMO_WORKOUT_CHAPTERS,
  formatChapterCountdown,
  parseWorkoutChapters,
} from "./workoutChapters";

describe("workout chapters", () => {
  it("parses intervalsJson and finds the live chapter", () => {
    const chapters = parseWorkoutChapters(
      JSON.stringify([
        { startTime: 40, endTime: 80, title: "Squat" },
        { startTime: 0, endTime: 40, title: "Warm up" },
      ])
    );
    expect(chapters.map((row) => row.title)).toEqual(["Warm up", "Squat"]);
    expect(chapterAtTime(chapters, 12)?.title).toBe("Warm up");
    expect(chapterCountdownSeconds(chapterAtTime(chapters, 12), 12)).toBe(28);
  });

  it("formats a single-line countdown", () => {
    expect(formatChapterCountdown(5)).toBe("0:05");
    expect(formatChapterCountdown(75)).toBe("1:15");
  });

  it("ships demo chapters for the Cast receiver preview", () => {
    expect(DEMO_WORKOUT_CHAPTERS.length).toBeGreaterThan(2);
    expect(chapterAtTime(DEMO_WORKOUT_CHAPTERS, 0)?.title).toBe("Arrive and breathe");
  });
});
