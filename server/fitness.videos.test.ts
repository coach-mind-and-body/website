import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getTableName } from "drizzle-orm";
import type { User } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { payloadLeaksStreamSecret, setStreamFetch } from "./stream";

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
import { fitnessRouter } from "./routers/fitness";

const STREAM_UID = "dddddddddddddddddddddddddddddddd";

type Row = Record<string, unknown>;

function thenable<T>(value: T) {
  const promise = Promise.resolve(value);
  return {
    where: () => thenable(value),
    orderBy: () => promise,
    limit: () => promise,
    then: promise.then.bind(promise),
  };
}

function memoryDb(seed: { videos?: Row[]; enrollments?: Row[]; memberships?: Row[] }) {
  const videos = (seed.videos ?? []).map((row) => ({ ...row }));
  const enrollments = (seed.enrollments ?? []).map((row) => ({ ...row }));
  const memberships = (seed.memberships ?? []).map((row) => ({ ...row }));

  return {
    select: (projection?: Record<string, unknown>) => ({
      from: (table: unknown) => {
        const name = getTableName(table as never);
        const rows =
          name === "enrollments"
            ? enrollments
            : name === "alumni_continuity_memberships"
              ? memberships
              : videos;
        if (projection && (name === "enrollments" || name === "alumni_continuity_memberships")) {
          return thenable(rows.map((row) => ({ status: row.status })));
        }
        return thenable(rows);
      },
    }),
    insert: () => ({
      values: async () => undefined,
    }),
    update: () => ({
      set: () => ({
        where: async () => undefined,
      }),
    }),
    delete: () => ({
      where: async () => undefined,
    }),
  };
}

function user(partial: Partial<User> & Pick<User, "id" | "role">): User {
  return {
    openId: `open-${partial.id}`,
    name: "Test",
    email: `user${partial.id}@example.com`,
    loginMethod: "email",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
    ...partial,
  } as User;
}

function ctx(u: User | null): TrpcContext {
  return { user: u, req: new Request("https://example.test/api/trpc") };
}

const streamVideo = {
  id: 11,
  title: "Stream workout",
  description: "Follow along",
  videoUrl: "",
  category: "Strength",
  intervalsJson: null,
  order: 0,
  streamUid: STREAM_UID,
  visibility: "members",
  durationSeconds: 900,
  thumbnailUrl: `https://customer-demoCode.cloudflarestream.com/${STREAM_UID}/thumbnails/thumbnail.jpg`,
  streamStatus: "ready",
  createdAt: new Date(),
  updatedAt: new Date(),
};

const youtubeVideo = {
  id: 4,
  title: "YouTube warmup",
  description: null,
  videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  category: "Stretching",
  intervalsJson: null,
  order: 0,
  streamUid: null,
  visibility: "members",
  durationSeconds: null,
  thumbnailUrl: null,
  streamStatus: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe("fitness workout video paywall", () => {
  beforeEach(() => {
    vi.mocked(getDb).mockResolvedValue(
      memoryDb({
        videos: [streamVideo, youtubeVideo],
        enrollments: [],
      }) as never
    );
  });

  afterEach(() => {
    setStreamFetch(null);
    vi.clearAllMocks();
  });

  it("lets signed-out viewers list videos without Stream UIDs or signed URLs", async () => {
    const caller = fitnessRouter.createCaller(ctx(null));
    const list = await caller.getVideos();
    expect(payloadLeaksStreamSecret(list, [STREAM_UID])).toBe(false);
    expect(JSON.stringify(list)).not.toContain("playbackUrl");
    const stream = list.find((row) => row.id === 11);
    const youtube = list.find((row) => row.id === 4);
    expect(stream?.locked).toBe(true);
    expect(stream?.videoUrl).toBe("");
    expect(stream?.thumbnailUrl).toBe("/api/workout-videos/11/thumbnail");
    expect(youtube?.videoUrl).toContain("youtube.com");
    expect(youtube?.locked).toBe(false);
  });

  it("refuses Stream playback tokens for signed-out viewers", async () => {
    const caller = fitnessRouter.createCaller(ctx(null));
    await expect(caller.getPlaybackUrl({ id: 11 })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("refuses Stream playback tokens for cancelled enrollments", async () => {
    vi.mocked(getDb).mockResolvedValue(
      memoryDb({
        videos: [streamVideo, youtubeVideo],
        enrollments: [{ userId: 8, status: "cancelled" }],
      }) as never
    );
    const caller = fitnessRouter.createCaller(ctx(user({ id: 8, role: "user" })));
    await expect(caller.getPlaybackUrl({ id: 11 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    const list = await caller.getVideos();
    expect(list.find((row) => row.id === 11)?.locked).toBe(true);
    expect(payloadLeaksStreamSecret(list, [STREAM_UID])).toBe(false);
  });

  it("refuses Stream playback tokens for pending enrollments", async () => {
    vi.mocked(getDb).mockResolvedValue(
      memoryDb({
        videos: [streamVideo],
        enrollments: [{ userId: 9, status: "pending" }],
      }) as never
    );
    const caller = fitnessRouter.createCaller(ctx(user({ id: 9, role: "user" })));
    await expect(caller.getPlaybackUrl({ id: 11 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("issues a signed Stream URL for an active enrollment and never returns the UID", async () => {
    vi.mocked(getDb).mockResolvedValue(
      memoryDb({
        videos: [streamVideo],
        enrollments: [{ userId: 5, status: "active" }],
      }) as never
    );
    const caller = fitnessRouter.createCaller(ctx(user({ id: 5, role: "user" })));
    const playback = await caller.getPlaybackUrl({ id: 11 });
    expect(playback.kind).toBe("stream");
    expect(playback.playbackUrl).toMatch(/cloudflarestream\.com\/.+\/manifest\/video\.m3u8/);
    expect(payloadLeaksStreamSecret(playback, [STREAM_UID])).toBe(false);
    const list = await caller.getVideos();
    expect(list[0]?.locked).toBe(false);
    expect(list[0]?.thumbnailUrl).toBe("/api/workout-videos/11/thumbnail");
    expect(payloadLeaksStreamSecret(list, [STREAM_UID])).toBe(false);
  });

  it("issues a signed Stream URL for a completed enrollment", async () => {
    vi.mocked(getDb).mockResolvedValue(
      memoryDb({
        videos: [streamVideo],
        enrollments: [{ userId: 6, status: "completed" }],
      }) as never
    );
    const caller = fitnessRouter.createCaller(ctx(user({ id: 6, role: "user" })));
    const playback = await caller.getPlaybackUrl({ id: 11 });
    expect(playback.kind).toBe("stream");
    expect(payloadLeaksStreamSecret(playback, [STREAM_UID])).toBe(false);
  });

  it("issues a signed Stream URL for an active $29/mo Alumni Continuity member", async () => {
    vi.mocked(getDb).mockResolvedValue(
      memoryDb({
        videos: [streamVideo],
        enrollments: [],
        memberships: [{ userId: 7, status: "active" }],
      }) as never
    );
    const caller = fitnessRouter.createCaller(ctx(user({ id: 7, role: "user" })));
    const playback = await caller.getPlaybackUrl({ id: 11 });
    expect(playback.kind).toBe("stream");
    expect(payloadLeaksStreamSecret(playback, [STREAM_UID])).toBe(false);
    const list = await caller.getVideos();
    expect(list[0]?.locked).toBe(false);
  });

  it("refuses Stream playback tokens for a paused Alumni Continuity membership", async () => {
    vi.mocked(getDb).mockResolvedValue(
      memoryDb({
        videos: [streamVideo],
        enrollments: [],
        memberships: [{ userId: 7, status: "paused" }],
      }) as never
    );
    const caller = fitnessRouter.createCaller(ctx(user({ id: 7, role: "user" })));
    await expect(caller.getPlaybackUrl({ id: 11 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("issues a signed Stream URL for an admin", async () => {
    const caller = fitnessRouter.createCaller(ctx(user({ id: 1, role: "admin" })));
    const playback = await caller.getPlaybackUrl({ id: 11 });
    expect(playback.kind).toBe("stream");
    expect(payloadLeaksStreamSecret(playback, [STREAM_UID])).toBe(false);
  });

  it("still returns the YouTube URL for fallback rows", async () => {
    vi.mocked(getDb).mockResolvedValue(
      memoryDb({
        videos: [youtubeVideo],
        enrollments: [],
      }) as never
    );
    const caller = fitnessRouter.createCaller(ctx(null));
    const playback = await caller.getPlaybackUrl({ id: 4 });
    expect(playback.kind).toBe("youtube");
    expect(playback.videoUrl).toContain("youtube.com");
  });
});
