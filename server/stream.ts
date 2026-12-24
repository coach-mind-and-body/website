import { importPKCS8, SignJWT } from "jose";
import { ENV } from "./_core/env";

/** Token lifetime long enough for a full workout plus pauses. Stream max is 24h. */
export const STREAM_TOKEN_TTL_SECONDS = 4 * 60 * 60;
export const STREAM_MAX_DURATION_SECONDS = 2 * 60 * 60;
export const STREAM_BASIC_UPLOAD_MAX_BYTES = 200 * 1024 * 1024;

export type StreamEnv = {
  cloudflareAccountId: string;
  cloudflareStreamApiToken: string;
  streamSigningKeyId: string;
  streamSigningKeyPem: string;
  streamCustomerCode: string;
};

export type StreamVideoDetails = {
  uid: string;
  ready: boolean;
  durationSeconds: number | null;
  thumbnailUrl: string | null;
  error: boolean;
};

export type DirectUploadTicket = {
  uid: string;
  uploadURL: string;
  protocol: "post" | "tus";
};

type FetchLike = typeof fetch;

let fetchImpl: FetchLike = fetch;

/** Test-only: swap the Stream HTTP client. */
export function setStreamFetch(next: FetchLike | null) {
  fetchImpl = next ?? fetch;
}

export function readStreamEnv(source: StreamEnv = ENV): StreamEnv {
  return {
    cloudflareAccountId: source.cloudflareAccountId.trim(),
    cloudflareStreamApiToken: source.cloudflareStreamApiToken.trim(),
    streamSigningKeyId: source.streamSigningKeyId.trim(),
    streamSigningKeyPem: source.streamSigningKeyPem.trim(),
    streamCustomerCode: source.streamCustomerCode.trim(),
  };
}

export function isStreamApiConfigured(source: StreamEnv = ENV): boolean {
  const env = readStreamEnv(source);
  return Boolean(env.cloudflareAccountId && env.cloudflareStreamApiToken);
}

export function isStreamSigningConfigured(source: StreamEnv = ENV): boolean {
  const env = readStreamEnv(source);
  return Boolean(env.streamSigningKeyId && env.streamSigningKeyPem && env.streamCustomerCode);
}

export function isStreamPlaybackConfigured(source: StreamEnv = ENV): boolean {
  return isStreamSigningConfigured(source);
}

export function streamNotConfiguredMessage(): string {
  return "Cloudflare Stream is not configured yet. Add the Stream environment variables on Railway, then try again.";
}

export function customerCode(raw: string): string {
  return raw.replace(/^customer-/, "").replace(/\.cloudflarestream\.com$/i, "");
}

export function decodeSigningPem(raw: string): string {
  const trimmed = raw.trim().replace(/\\n/g, "\n");
  if (trimmed.includes("BEGIN")) return trimmed;
  try {
    const decoded = Buffer.from(trimmed, "base64").toString("utf8").trim();
    if (decoded.includes("BEGIN")) return decoded;
  } catch {
    // Fall through — caller will fail when importing the key.
  }
  return trimmed;
}

function apiBase(env: StreamEnv): string {
  return `https://api.cloudflare.com/client/v4/accounts/${env.cloudflareAccountId}/stream`;
}

function authHeaders(env: StreamEnv): HeadersInit {
  return {
    Authorization: `Bearer ${env.cloudflareStreamApiToken}`,
  };
}

async function readCloudflareJson(res: Response): Promise<any> {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return { success: false, errors: [{ message: "Cloudflare Stream returned a non-JSON response" }] };
  }
}

function cloudflareErrorMessage(payload: any, fallback: string): string {
  const first = Array.isArray(payload?.errors) ? payload.errors[0] : null;
  const message = typeof first?.message === "string" ? first.message : "";
  return message || fallback;
}

export async function createDirectUpload(input: {
  fileSize: number;
  fileName?: string;
  env?: StreamEnv;
}): Promise<DirectUploadTicket> {
  const env = readStreamEnv(input.env ?? ENV);
  if (!isStreamApiConfigured(env)) {
    throw new Error(streamNotConfiguredMessage());
  }

  if (input.fileSize > STREAM_BASIC_UPLOAD_MAX_BYTES) {
    return createTusUpload({ ...input, env });
  }

  const res = await fetchImpl(`${apiBase(env)}/direct_upload`, {
    method: "POST",
    headers: {
      ...authHeaders(env),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      maxDurationSeconds: STREAM_MAX_DURATION_SECONDS,
      requireSignedURLs: true,
    }),
  });
  const payload = await readCloudflareJson(res);
  const uid = payload?.result?.uid;
  const uploadURL = payload?.result?.uploadURL;
  if (!res.ok || !payload?.success || typeof uid !== "string" || typeof uploadURL !== "string") {
    throw new Error(cloudflareErrorMessage(payload, "Could not start a Stream upload"));
  }
  return { uid, uploadURL, protocol: "post" };
}

async function createTusUpload(input: {
  fileSize: number;
  fileName?: string;
  env: StreamEnv;
}): Promise<DirectUploadTicket> {
  const metadata = [
    `maxDurationSeconds ${Buffer.from(String(STREAM_MAX_DURATION_SECONDS)).toString("base64")}`,
    "requiresignedurls",
  ];
  if (input.fileName) {
    metadata.push(`name ${Buffer.from(input.fileName).toString("base64")}`);
  }

  const res = await fetchImpl(`${apiBase(input.env)}?direct_user=true`, {
    method: "POST",
    headers: {
      ...authHeaders(input.env),
      "Tus-Resumable": "1.0.0",
      "Upload-Length": String(input.fileSize),
      "Upload-Metadata": metadata.join(","),
    },
  });
  const uid = res.headers.get("stream-media-id") ?? "";
  const uploadURL = res.headers.get("Location") ?? "";
  if (!res.ok || !uid || !uploadURL) {
    const payload = await readCloudflareJson(res);
    throw new Error(cloudflareErrorMessage(payload, "Could not start a Stream tus upload"));
  }
  return { uid, uploadURL, protocol: "tus" };
}

export async function getStreamVideo(uid: string, envSource: StreamEnv = ENV): Promise<StreamVideoDetails> {
  const env = readStreamEnv(envSource);
  if (!isStreamApiConfigured(env)) {
    throw new Error(streamNotConfiguredMessage());
  }
  const res = await fetchImpl(`${apiBase(env)}/${encodeURIComponent(uid)}`, {
    headers: authHeaders(env),
  });
  const payload = await readCloudflareJson(res);
  if (!res.ok || !payload?.success || !payload?.result) {
    throw new Error(cloudflareErrorMessage(payload, "Could not read Stream video status"));
  }
  const result = payload.result;
  const state = String(result?.status?.state ?? "");
  const duration = typeof result?.duration === "number" && result.duration > 0 ? Math.round(result.duration) : null;
  return {
    uid,
    ready: Boolean(result?.readyToStream) || state === "ready",
    durationSeconds: duration,
    thumbnailUrl: typeof result?.thumbnail === "string" ? result.thumbnail : null,
    error: state === "error",
  };
}

export async function deleteStreamVideo(uid: string, envSource: StreamEnv = ENV): Promise<void> {
  const env = readStreamEnv(envSource);
  if (!isStreamApiConfigured(env) || !uid) return;
  await fetchImpl(`${apiBase(env)}/${encodeURIComponent(uid)}`, {
    method: "DELETE",
    headers: authHeaders(env),
  });
}

export function publicWorkoutThumbnailPath(videoId: number): string {
  return `/api/workout-videos/${videoId}/thumbnail`;
}

export async function signedStreamThumbnailUrl(input: {
  uid: string;
  env?: StreamEnv;
  nowSeconds?: number;
}): Promise<string> {
  const signed = await signStreamPlayback({
    uid: input.uid,
    env: input.env,
    nowSeconds: input.nowSeconds,
    ttlSeconds: 60 * 60,
  });
  const env = readStreamEnv(input.env ?? ENV);
  const code = customerCode(env.streamCustomerCode);
  return `https://customer-${code}.cloudflarestream.com/${signed.token}/thumbnails/thumbnail.jpg?height=720`;
}

export async function fetchStreamThumbnailBytes(input: {
  uid: string;
  env?: StreamEnv;
}): Promise<{ body: Buffer; contentType: string } | null> {
  const env = readStreamEnv(input.env ?? ENV);
  const urls: string[] = [];
  if (isStreamSigningConfigured(env)) {
    urls.push(await signedStreamThumbnailUrl({ uid: input.uid, env }));
  } else if (isStreamApiConfigured(env)) {
    const details = await getStreamVideo(input.uid, env);
    if (details.thumbnailUrl) urls.push(details.thumbnailUrl);
  }
  for (const url of urls) {
    try {
      const res = await fetchImpl(url);
      if (!res.ok) continue;
      const contentType = res.headers.get("content-type") || "image/jpeg";
      if (!contentType.startsWith("image/")) continue;
      const body = Buffer.from(await res.arrayBuffer());
      if (body.length === 0) continue;
      return { body, contentType };
    } catch {
      // Try the next source, then the caller falls back to a placeholder.
    }
  }
  return null;
}

export async function signStreamPlayback(input: {
  uid: string;
  ttlSeconds?: number;
  env?: StreamEnv;
  nowSeconds?: number;
}): Promise<{ token: string; expiresAt: Date; playbackUrl: string; iframeUrl: string }> {
  const env = readStreamEnv(input.env ?? ENV);
  if (!isStreamSigningConfigured(env)) {
    throw new Error(streamNotConfiguredMessage());
  }
  const ttl = Math.min(input.ttlSeconds ?? STREAM_TOKEN_TTL_SECONDS, 24 * 60 * 60);
  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  const exp = now + ttl;
  const pem = decodeSigningPem(env.streamSigningKeyPem);
  const key = await importPKCS8(pem, "RS256");
  const token = await new SignJWT({ kid: env.streamSigningKeyId })
    .setProtectedHeader({ alg: "RS256", kid: env.streamSigningKeyId })
    .setSubject(input.uid)
    .setIssuedAt(now)
    .setNotBefore(now - 60)
    .setExpirationTime(exp)
    .sign(key);

  const code = customerCode(env.streamCustomerCode);
  const host = `https://customer-${code}.cloudflarestream.com/${token}`;
  return {
    token,
    expiresAt: new Date(exp * 1000),
    playbackUrl: `${host}/manifest/video.m3u8`,
    iframeUrl: `${host}/iframe`,
  };
}

/** True when a payload still contains a raw Stream UID or an unsigned Stream URL. */
export function payloadLeaksStreamSecret(payload: unknown, uids: string[]): boolean {
  const text = JSON.stringify(payload);
  if (!text) return false;
  for (const uid of uids) {
    if (uid && text.includes(uid)) return true;
  }
  if (/cloudflarestream\.com\/[a-f0-9]{32}\//i.test(text)) return true;
  if (/"streamUid"\s*:/.test(text)) return true;
  return false;
}
