import { TRPCError } from "@trpc/server";
import { decidePublicFormSpam, type PublicFormSpamInput } from "@shared/formSpam";
import { getClientIp, rateLimit } from "./rateLimit";

export const PUBLIC_FORM_RATE_LIMIT = 30;
export const PUBLIC_FORM_RATE_WINDOW_MS = 10 * 60 * 1000;

export function enforcePublicFormGuard(input: {
  req: Request;
  bucket: string;
  spam: PublicFormSpamInput;
  limit?: number;
  windowMs?: number;
}): "allow" | "drop" {
  const ip = getClientIp(input.req);
  const limit = rateLimit(
    `${input.bucket}:${ip}`,
    input.limit ?? PUBLIC_FORM_RATE_LIMIT,
    input.windowMs ?? PUBLIC_FORM_RATE_WINDOW_MS
  );
  if (!limit.allowed) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "Too many tries from this connection. Please wait a few minutes.",
    });
  }
  return decidePublicFormSpam(input.spam);
}
