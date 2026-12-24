import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getTableName } from "drizzle-orm";
import { payloadLeaksStreamSecret, setStreamFetch } from "./stream";
import {
  handleWorkoutVideoThumbnailRequest,
  thumbnailResponseLeaksSecrets,
} from "./workoutVideoThumbnail";
import { toPublicWorkoutVideo, type WorkoutVideoRow } from "./workoutVideoAccess";

vi.mock("./db", () => ({
  getDb: vi.fn(),
}));

vi.mock("./_core/env", async () => {
  const { generateKeyPairSync } = await import("node:crypto");
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  return {
    ENV: {
      cloudflareAccountId: "acct_test",
      cloudflareStreamApiToken: "token_test",
      streamSigningKeyId: "kid_test",
      streamSigningKeyPem: pem,
      streamCustomerCode: "demoCode",
    },
  };
});

import { getDb } from "./db";

const STREAM_UID = "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee";

function thenable<T>(value: T) {
  const promise = Promise.resolve(value);
  return {
    where: () => thenable(value),
    limit: () => promise,
    then: promise.then.bind(promise),
  };
}

function memoryDb(videos: Record<string, unknown>[]) {
  return {
    select: () => ({
      from: (table: unknown) => {
        const name = getTableName(table as never);
        return thenable(name === "workout_videos" ? videos : []);
      },
    }),
  };
}

const streamVideo = {
  id: 21,
  title: "Stream workout",
  description: null,
  videoUrl: "",
  category: "Strength",
  intervalsJson: null,
  order: 0,
  streamUid: STREAM_UID,
  visibility: "members",
  durationSeconds: 900,
  thumbnailUrl: `https://customer-demoCode.cloudflarestream.com/${STREAM_UID}/thumbnails/thumbnail.jpg`,
  streamStatus: "ready",
};

describe("workout thumbnail proxy", () => {
  beforeEach(() => {
    vi.mocked(getDb).mockResolvedValue(memoryDb([streamVideo]) as never);
  });

  afterEach(() => {
    setStreamFetch(null);
    vi.clearAllMocks();
  });

  it("returns proxied image bytes without leaking the Stream UID or token URL", async () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
    const fetchMock = vi.fn(async (url: string) => {
      expect(String(url)).toContain("/thumbnails/thumbnail.jpg");
      expect(String(url)).not.toContain(STREAM_UID);
      return new Response(jpeg, { status: 200, headers: { "Content-Type": "image/jpeg" } });
    });
    setStreamFetch(fetchMock as unknown as typeof fetch);

    const response = await handleWorkoutVideoThumbnailRequest(
      new Request("https://example.test/api/workout-videos/21/thumbnail"),
      21
    );
    const body = Buffer.from(await response.arrayBuffer());
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/jpeg");
    expect(response.headers.get("cache-control")).toContain("max-age=300");
    expect(response.headers.get("location")).toBeNull();
    expect(body.equals(jpeg)).toBe(true);
    expect(thumbnailResponseLeaksSecrets(response, body.toString("utf8"), [STREAM_UID])).toBe(false);
    expect(payloadLeaksStreamSecret({ url: response.url }, [STREAM_UID])).toBe(false);
  });

  it("falls back to a placeholder when Stream is unreachable", async () => {
    setStreamFetch((async () => new Response("nope", { status: 502 })) as unknown as typeof fetch);
    const response = await handleWorkoutVideoThumbnailRequest(
      new Request("https://example.test/api/workout-videos/21/thumbnail"),
      21
    );
    const text = await response.text();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("image/svg+xml");
    expect(text).toContain("#C9A96E");
    expect(thumbnailResponseLeaksSecrets(response, text, [STREAM_UID])).toBe(false);
  });

  it("never puts a Stream UID on the public list thumbnail path", () => {
    const pub = toPublicWorkoutVideo(streamVideo as WorkoutVideoRow, true);
    expect(pub.thumbnailUrl).toBe("/api/workout-videos/21/thumbnail");
    expect(payloadLeaksStreamSecret(pub, [STREAM_UID])).toBe(false);
  });
});
