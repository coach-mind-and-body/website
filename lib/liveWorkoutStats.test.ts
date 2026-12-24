import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  effortZone,
  formatElapsed,
  reduceLiveWorkout,
  shouldSkipPhoneHealthSave,
} from "./liveWorkoutStats";

const swiftLogic = readFileSync(
  path.resolve(import.meta.dirname, "../apps/HabitTracker/Shared/LiveWorkoutLogic.swift"),
  "utf8",
);

describe("formatElapsed", () => {
  it("formats under an hour as 12:30", () => {
    expect(formatElapsed(12 * 60 + 30)).toBe("12:30");
  });

  it("formats an hour-plus session as 1:02:45", () => {
    expect(formatElapsed(1 * 3600 + 2 * 60 + 45)).toBe("1:02:45");
  });

  it("keeps seconds on two digits", () => {
    expect(formatElapsed(5)).toBe("0:05");
    expect(formatElapsed(0)).toBe("0:00");
  });
});

describe("effortZone", () => {
  const now = new Date("2026-12-24T12:00:00Z");
  const birth = new Date("1976-12-24T12:00:00Z"); // 50 years old, max HR 170

  it("returns null when date of birth is missing", () => {
    expect(effortZone(120, null, now)).toBeNull();
  });

  it("returns null when heart rate is missing", () => {
    expect(effortZone(null, birth, now)).toBeNull();
  });

  it("maps Easy / Steady / Strong from max-heart-rate ratios", () => {
    expect(effortZone(100, birth, now)).toBe("easy"); // 100/170 ≈ 0.59
    expect(effortZone(110, birth, now)).toBe("steady"); // 110/170 ≈ 0.65
    expect(effortZone(140, birth, now)).toBe("strong"); // 140/170 ≈ 0.82
  });
});

describe("shouldSkipPhoneHealthSave", () => {
  it("skips when Watch already saved the workout", () => {
    expect(
      shouldSkipPhoneHealthSave({
        savedByWatch: true,
        existingDurationsMinutes: [],
        minutes: 20,
      }),
    ).toBe(true);
  });

  it("skips when Health already has a workout within 2 minutes", () => {
    expect(
      shouldSkipPhoneHealthSave({
        savedByWatch: false,
        existingDurationsMinutes: [21],
        minutes: 20,
      }),
    ).toBe(true);
  });

  it("saves when Watch did not write and no nearby duration exists", () => {
    expect(
      shouldSkipPhoneHealthSave({
        savedByWatch: false,
        existingDurationsMinutes: [40],
        minutes: 20,
      }),
    ).toBe(false);
  });
});

describe("reduceLiveWorkout", () => {
  it("walks start → mirrored → pause → resume → end → saved", () => {
    let phase = reduceLiveWorkout("idle", "start");
    expect(phase).toBe("starting");
    phase = reduceLiveWorkout(phase, "mirrored");
    expect(phase).toBe("running");
    phase = reduceLiveWorkout(phase, "pause");
    expect(phase).toBe("paused");
    phase = reduceLiveWorkout(phase, "resume");
    expect(phase).toBe("running");
    phase = reduceLiveWorkout(phase, "end");
    expect(phase).toBe("ending");
    phase = reduceLiveWorkout(phase, "saved");
    expect(phase).toBe("ended");
  });

  it("recovers after disconnect and relaunch", () => {
    expect(reduceLiveWorkout("running", "disconnect")).toBe("disconnected");
    expect(reduceLiveWorkout("disconnected", "reconnect")).toBe("running");
    expect(reduceLiveWorkout("idle", "recover")).toBe("recovering");
    expect(reduceLiveWorkout("recovering", "mirrored")).toBe("running");
  });
});

describe("Swift live workout logic stays aligned", () => {
  it("keeps the same elapsed examples and 2-minute dedupe in LiveWorkoutLogic.swift", () => {
    expect(swiftLogic).toContain('"%d:%02d:%02d"');
    expect(swiftLogic).toContain('"%d:%02d"');
    expect(swiftLogic).toContain("static let dedupeMinutes = 2");
    expect(swiftLogic).toContain("static let easyUpperRatio = 0.60");
    expect(swiftLogic).toContain("static let steadyUpperRatio = 0.75");
  });
});
