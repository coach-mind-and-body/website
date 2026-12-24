/** Hidden field bots fill. Real people never see it. */
export const FORM_HONEYPOT_FIELD = "companyWebsite";

/** Milliseconds a real person needs to finish a short contact form. */
export const FORM_MIN_SUBMIT_MS = 1200;

export type PublicFormSpamInput = {
  honeypot?: string | null;
  formStartedAt?: number | null;
  name?: string | null;
  email?: string | null;
  notes?: string | null;
};

export type PublicFormSpamDecision = "allow" | "drop";

const URLISH = /https?:\/\/|www\./i;

/** A filled honeypot that looks like a URL. Names and blank values are not bots. */
export function isFormHoneypot(value: string | undefined | null): boolean {
  if (!value) return false;
  return URLISH.test(value);
}

export function submittedTooFast(formStartedAt: number | null | undefined, now = Date.now()): boolean {
  if (formStartedAt == null || !Number.isFinite(formStartedAt)) return false;
  if (formStartedAt > now + 5 * 60 * 1000) return false;
  return now - formStartedAt < FORM_MIN_SUBMIT_MS;
}

export function looksLikeSpamLead(input: {
  name?: string | null;
  email?: string | null;
  notes?: string | null;
}): boolean {
  const name = (input.name ?? "").trim();
  const email = (input.email ?? "").trim();
  const notes = (input.notes ?? "").trim();
  if (URLISH.test(name) || URLISH.test(notes)) return true;
  if (name && /^[\d\s()+.-]+$/.test(name) && name.replace(/\D/g, "").length >= 7) return true;
  if (email && !email.includes("@")) return true;
  const urlCount = `${name} ${notes}`.match(/https?:\/\//gi)?.length ?? 0;
  return urlCount >= 2;
}

/**
 * Drop obvious bots without asking a real person to solve a puzzle.
 * Missing honeypot/timing fields stay allowed so older clients keep working.
 */
export function decidePublicFormSpam(input: PublicFormSpamInput, now = Date.now()): PublicFormSpamDecision {
  if (isFormHoneypot(input.honeypot)) return "drop";
  if (submittedTooFast(input.formStartedAt, now)) return "drop";
  if (looksLikeSpamLead(input)) return "drop";
  return "allow";
}

