import { continuityGrantsAppAccess, type ContinuityStatus } from "./alumniContinuity";
import { enrollmentGrantsContent, type ContentEnrollmentStatus } from "./programAccess";
import { publicWorkoutThumbnailPath } from "./stream";

export type WorkoutViewer = {
  id: number;
  role: string | null | undefined;
} | null;

export type WorkoutVideoRow = {
  id: number;
  title: string;
  description: string | null;
  videoUrl: string;
  category: string;
  intervalsJson: string | null;
  order: number;
  streamUid?: string | null;
  visibility?: "members" | "teaser" | null;
  durationSeconds?: number | null;
  thumbnailUrl?: string | null;
  streamStatus?: "pending" | "ready" | "error" | null;
  createdAt?: Date | string;
  updatedAt?: Date | string;
};

export type PublicWorkoutVideo = {
  id: number;
  title: string;
  description: string | null;
  videoUrl: string;
  category: string;
  intervalsJson: string | null;
  order: number;
  durationSeconds: number | null;
  thumbnailUrl: string | null;
  playbackKind: "youtube" | "stream";
  locked: boolean;
  streamReady: boolean;
  createdAt?: Date | string;
  updatedAt?: Date | string;
};

export function isYouTubeOrVimeoUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  return /youtube\.com|youtu\.be|vimeo\.com/i.test(url);
}

export function isStreamWorkout(row: Pick<WorkoutVideoRow, "streamUid" | "videoUrl">): boolean {
  return Boolean(row.streamUid) && !isYouTubeOrVimeoUrl(row.videoUrl);
}

/**
 * Active or completed enrollment in any program, an active Alumni Continuity
 * membership, plus admins. Paused/cancelled continuity does not open the library.
 */
export function canPlayMemberWorkouts(input: {
  user: WorkoutViewer;
  enrollmentStatuses: Array<ContentEnrollmentStatus | string | null | undefined>;
  continuityStatuses?: Array<ContinuityStatus | string | null | undefined>;
}): boolean {
  if (!input.user) return false;
  if (input.user.role === "admin") return true;
  if ((input.continuityStatuses ?? []).some((status) => continuityGrantsAppAccess(status))) {
    return true;
  }
  return input.enrollmentStatuses.some((status) =>
    enrollmentGrantsContent(status as ContentEnrollmentStatus)
  );
}

export function toPublicWorkoutVideo(row: WorkoutVideoRow, canPlayMembers: boolean): PublicWorkoutVideo {
  const stream = isStreamWorkout(row);
  const youtubeFallback = isYouTubeOrVimeoUrl(row.videoUrl);
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    // Keep YouTube/Vimeo URLs so existing rows stay playable. Never send Stream UIDs.
    videoUrl: youtubeFallback ? row.videoUrl : "",
    category: row.category,
    intervalsJson: row.intervalsJson,
    order: row.order,
    durationSeconds: row.durationSeconds ?? null,
    // Stream thumbnail URLs contain the UID, so clients only get the signed proxy path.
    thumbnailUrl: stream ? publicWorkoutThumbnailPath(row.id) : row.thumbnailUrl ?? null,
    playbackKind: stream ? "stream" : "youtube",
    locked: stream ? !canPlayMembers : false,
    streamReady: stream ? row.streamStatus === "ready" : true,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function toAdminWorkoutVideo(row: WorkoutVideoRow) {
  return {
    ...toPublicWorkoutVideo(row, true),
    videoUrl: row.videoUrl,
    streamUid: row.streamUid ?? null,
    visibility: row.visibility ?? "members",
    thumbnailUrl: row.thumbnailUrl ?? null,
    streamStatus: row.streamStatus ?? null,
  };
}
