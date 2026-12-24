import { describe, expect, it } from "vitest";
import {
  canPlayMemberWorkouts,
  toPublicWorkoutVideo,
  type WorkoutVideoRow,
} from "./workoutVideoAccess";
import { payloadLeaksStreamSecret } from "./stream";

const streamRow: WorkoutVideoRow = {
  id: 9,
  title: "Gentle strength",
  description: "Follow along",
  videoUrl: "",
  category: "Strength",
  intervalsJson: null,
  order: 0,
  streamUid: "a1b2c3d4e5f60718293a4b5c6d7e8f90",
  visibility: "members",
  durationSeconds: 1200,
  thumbnailUrl: "https://customer-demo.cloudflarestream.com/a1b2c3d4e5f60718293a4b5c6d7e8f90/thumbnails/thumbnail.jpg",
  streamStatus: "ready",
};

const youtubeRow: WorkoutVideoRow = {
  id: 3,
  title: "YouTube warmup",
  description: null,
  videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  category: "Stretching",
  intervalsJson: null,
  order: 0,
  streamUid: null,
};

describe("canPlayMemberWorkouts", () => {
  it("denies signed-out viewers", () => {
    expect(canPlayMemberWorkouts({ user: null, enrollmentStatuses: ["active"] })).toBe(false);
  });

  it("denies pending enrollments", () => {
    expect(
      canPlayMemberWorkouts({ user: { id: 2, role: "user" }, enrollmentStatuses: ["pending"] })
    ).toBe(false);
  });

  it("denies cancelled enrollments", () => {
    expect(
      canPlayMemberWorkouts({ user: { id: 2, role: "user" }, enrollmentStatuses: ["cancelled"] })
    ).toBe(false);
  });

  it("allows active enrollments", () => {
    expect(
      canPlayMemberWorkouts({ user: { id: 2, role: "user" }, enrollmentStatuses: ["active"] })
    ).toBe(true);
  });

  it("allows completed enrollments", () => {
    expect(
      canPlayMemberWorkouts({ user: { id: 2, role: "user" }, enrollmentStatuses: ["completed"] })
    ).toBe(true);
  });

  it("allows admins without an enrollment", () => {
    expect(
      canPlayMemberWorkouts({ user: { id: 1, role: "admin" }, enrollmentStatuses: [] })
    ).toBe(true);
  });

  it("allows an active $29/mo Alumni Continuity membership without a program enrollment", () => {
    expect(
      canPlayMemberWorkouts({
        user: { id: 4, role: "user" },
        enrollmentStatuses: [],
        continuityStatuses: ["active"],
      })
    ).toBe(true);
  });

  it("denies paused or cancelled Alumni Continuity memberships", () => {
    expect(
      canPlayMemberWorkouts({
        user: { id: 4, role: "user" },
        enrollmentStatuses: [],
        continuityStatuses: ["paused"],
      })
    ).toBe(false);
    expect(
      canPlayMemberWorkouts({
        user: { id: 4, role: "user" },
        enrollmentStatuses: ["cancelled"],
        continuityStatuses: ["cancelled"],
      })
    ).toBe(false);
  });
});

describe("toPublicWorkoutVideo", () => {
  it("never returns a Stream UID or Stream thumbnail URL", () => {
    const locked = toPublicWorkoutVideo(streamRow, false);
    const open = toPublicWorkoutVideo(streamRow, true);
    expect(payloadLeaksStreamSecret(locked, [streamRow.streamUid!])).toBe(false);
    expect(payloadLeaksStreamSecret(open, [streamRow.streamUid!])).toBe(false);
    expect(locked).not.toHaveProperty("streamUid");
    expect(open.videoUrl).toBe("");
    expect(open.thumbnailUrl).toBe("/api/workout-videos/9/thumbnail");
    expect(locked.thumbnailUrl).toBe("/api/workout-videos/9/thumbnail");
    expect(locked.locked).toBe(true);
    expect(open.locked).toBe(false);
    expect(open.playbackKind).toBe("stream");
  });

  it("keeps YouTube rows playable without membership", () => {
    const pub = toPublicWorkoutVideo(youtubeRow, false);
    expect(pub.videoUrl).toBe(youtubeRow.videoUrl);
    expect(pub.playbackKind).toBe("youtube");
    expect(pub.locked).toBe(false);
  });
});
