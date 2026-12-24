import { eq } from "drizzle-orm";
import { workoutVideos } from "../drizzle/schema";
import { getDb } from "./db";
import {
  fetchStreamThumbnailBytes,
  payloadLeaksStreamSecret,
} from "./stream";
import { isStreamWorkout, type WorkoutVideoRow } from "./workoutVideoAccess";

const PLACEHOLDER_SVG = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720" role="img" aria-label="Workout thumbnail">
  <rect width="1280" height="720" fill="#F0E8E4"/>
  <circle cx="640" cy="360" r="54" fill="#C9A96E"/>
  <polygon points="624,332 624,388 676,360" fill="#FAF5F5"/>
</svg>`;

export function workoutThumbnailPlaceholderResponse(): Response {
  return new Response(PLACEHOLDER_SVG, {
    status: 200,
    headers: thumbnailHeaders("image/svg+xml", "public, max-age=60"),
  });
}

function thumbnailHeaders(contentType: string, cacheControl: string): HeadersInit {
  return {
    "Content-Type": contentType,
    "Cache-Control": cacheControl,
    "X-Content-Type-Options": "nosniff",
  };
}

export function thumbnailResponseLeaksSecrets(
  response: Response,
  bodyText: string,
  uids: string[]
): boolean {
  const headerDump = [...response.headers.entries()].map(([key, value]) => `${key}:${value}`).join("\n");
  return payloadLeaksStreamSecret({ bodyText, headerDump, location: response.headers.get("location") }, uids);
}

export async function handleWorkoutVideoThumbnailRequest(
  _req: Request,
  videoId: number
): Promise<Response> {
  if (!Number.isInteger(videoId) || videoId <= 0) {
    return new Response("Not found", { status: 404 });
  }

  const db = await getDb();
  if (!db) {
    return workoutThumbnailPlaceholderResponse();
  }

  const [row] = await db.select().from(workoutVideos).where(eq(workoutVideos.id, videoId)).limit(1);
  if (!row) {
    return new Response("Not found", { status: 404 });
  }

  if (!isStreamWorkout(row as WorkoutVideoRow) || !row.streamUid) {
    return new Response("Not found", { status: 404 });
  }

  try {
    const image = await fetchStreamThumbnailBytes({ uid: row.streamUid });
    if (!image) {
      return workoutThumbnailPlaceholderResponse();
    }
    return new Response(new Uint8Array(image.body), {
      status: 200,
      headers: thumbnailHeaders(image.contentType, "public, max-age=300, stale-while-revalidate=600"),
    });
  } catch (error) {
    console.error("[workout-thumbnail]", error);
    return workoutThumbnailPlaceholderResponse();
  }
}
