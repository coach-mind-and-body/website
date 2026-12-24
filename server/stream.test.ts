import { generateKeyPairSync } from "node:crypto";
import { decodeJwt, decodeProtectedHeader, jwtVerify, importSPKI } from "jose";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createDirectUpload,
  decodeSigningPem,
  payloadLeaksStreamSecret,
  publicWorkoutThumbnailPath,
  setStreamFetch,
  signedStreamThumbnailUrl,
  signStreamPlayback,
  STREAM_BASIC_UPLOAD_MAX_BYTES,
  type StreamEnv,
} from "./stream";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const publicPem = publicKey.export({ type: "spki", format: "pem" }).toString();

const env: StreamEnv = {
  cloudflareAccountId: "acct_test",
  cloudflareStreamApiToken: "token_test",
  streamSigningKeyId: "kid_test",
  streamSigningKeyPem: Buffer.from(pem).toString("base64"),
  streamCustomerCode: "demoCode",
};

afterEach(() => {
  setStreamFetch(null);
});

describe("decodeSigningPem", () => {
  it("accepts a raw PEM and a base64-encoded PEM", () => {
    expect(decodeSigningPem(pem)).toContain("BEGIN");
    expect(decodeSigningPem(Buffer.from(pem).toString("base64"))).toContain("BEGIN");
  });
});

describe("signStreamPlayback", () => {
  it("signs an RS256 token and builds a customer HLS URL without putting the UID in the path", async () => {
    const uid = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
    const nowSeconds = Math.floor(Date.now() / 1000);
    const signed = await signStreamPlayback({
      uid,
      env,
      nowSeconds,
      ttlSeconds: 3600,
    });

    expect(signed.playbackUrl).toBe(
      `https://customer-demoCode.cloudflarestream.com/${signed.token}/manifest/video.m3u8`
    );
    expect(signed.playbackUrl).not.toContain(uid);
    expect(payloadLeaksStreamSecret({ playbackUrl: signed.playbackUrl }, [uid])).toBe(false);

    const header = decodeProtectedHeader(signed.token);
    expect(header.alg).toBe("RS256");
    expect(header.kid).toBe("kid_test");

    const payload = decodeJwt(signed.token);
    expect(payload.sub).toBe(uid);
    expect(payload.exp).toBe(nowSeconds + 3600);
    expect(payload).not.toHaveProperty("accessRules");

    const key = await importSPKI(publicPem, "RS256");
    await expect(jwtVerify(signed.token, key)).resolves.toBeTruthy();
  });

  it("builds a signed thumbnail URL that never puts the UID in the path", async () => {
    const uid = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
    const url = await signedStreamThumbnailUrl({ uid, env, nowSeconds: Math.floor(Date.now() / 1000) });
    expect(url).toMatch(/cloudflarestream\.com\/.+\/thumbnails\/thumbnail\.jpg/);
    expect(url).not.toContain(uid);
    expect(publicWorkoutThumbnailPath(12)).toBe("/api/workout-videos/12/thumbnail");
    expect(payloadLeaksStreamSecret({ thumbnailUrl: publicWorkoutThumbnailPath(12) }, [uid])).toBe(false);
  });
});

describe("createDirectUpload", () => {
  it("requests a signed-URL basic upload for files under 200 MB", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          success: true,
          result: { uid: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb", uploadURL: "https://upload.example/one" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    setStreamFetch(fetchMock as unknown as typeof fetch);

    const ticket = await createDirectUpload({ fileSize: 12_000_000, env });
    expect(ticket).toEqual({
      uid: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
      uploadURL: "https://upload.example/one",
      protocol: "post",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(String(init.body)).toContain("requireSignedURLs");
    expect(String(init.body)).not.toContain("token_test");
  });

  it("uses tus for files over 200 MB and reads the UID from stream-media-id", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(null, {
        status: 201,
        headers: {
          Location: "https://upload.example/tus",
          "stream-media-id": "cccccccccccccccccccccccccccccccc",
        },
      })
    );
    setStreamFetch(fetchMock as unknown as typeof fetch);

    const ticket = await createDirectUpload({
      fileSize: STREAM_BASIC_UPLOAD_MAX_BYTES + 1,
      fileName: "workout.mp4",
      env,
    });
    expect(ticket.protocol).toBe("tus");
    expect(ticket.uid).toBe("cccccccccccccccccccccccccccccccc");
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const headers = init.headers as Record<string, string>;
    expect(headers["Tus-Resumable"]).toBe("1.0.0");
    expect(headers["Upload-Metadata"]).toContain("requiresignedurls");
  });
});
