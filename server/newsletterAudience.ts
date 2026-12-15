/**
 * Resolve newsletter recipients for finance / health / snack_hack / all audiences.
 */
import { and, eq, inArray, isNotNull, ne } from "drizzle-orm";
import {
  enrollments,
  fpuLeads,
  leads,
  seasonalCampaignSignups,
  seasonalCampaigns,
  subscribers,
  users,
} from "../drizzle/schema";
import type { getDb } from "./db";
import { isEmailOptedOut, parseSegments } from "./emailMarketing";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

/** Segment flag for manually managed finance newsletter list */
export const NEWSLETTER_FINANCE_SEGMENT = "newsletter_finance";

/** Segment prefix for gift calendar signups, e.g. "gift_calendar_12-days-of-christmas". */
export const GIFT_CALENDAR_SEGMENT_PREFIX = "gift_calendar_";

export function giftCalendarSegment(campaignSlug: string): string {
  return `${GIFT_CALENDAR_SEGMENT_PREFIX}${campaignSlug}`;
}

export type NewsletterAudienceGroup =
  | "finance"
  | "health"
  | "all"
  | "snack_hack"
  | "real_food_reset"
  | "gift_calendar";

export type NewsletterRecipient = {
  email: string;
  firstName: string;
  source: string;
};

export type AudienceResolveOptions = {
  audienceGroup: NewsletterAudienceGroup;
  excludeEnrolled?: boolean;
  excludeEmails?: string[];
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(email: string): string {
  return email.toLowerCase().trim();
}

function firstNameFrom(name: string | null | undefined, email: string): string {
  if (name?.trim()) {
    const part = name.trim().split(/\s+/)[0];
    if (part && !part.includes("@")) return part;
  }
  const local = email.split("@")[0] || "friend";
  return local.charAt(0).toUpperCase() + local.slice(1);
}

function isFinanceSegment(segments: string[]): boolean {
  return segments.some(
    (s) =>
      s === "fpu" ||
      s === NEWSLETTER_FINANCE_SEGMENT ||
      s.startsWith("fpu_") ||
      s.includes("financial") ||
      s === "fpu_interest"
  );
}

function isSnackHackSegment(segments: string[]): boolean {
  return segments.some(
    (s) =>
      s === "leadgen_snack_hack" ||
      s.includes("snack_hack") ||
      s.includes("snack-hack")
  );
}

function isRealFoodResetSegment(segments: string[]): boolean {
  return segments.some(
    (s) =>
      s === "leadgen_real_food_reset" ||
      s.includes("real_food_reset") ||
      s.includes("real-food-reset")
  );
}

function isGiftCalendarSegment(segments: string[]): boolean {
  return segments.some((s) => s.startsWith(GIFT_CALENDAR_SEGMENT_PREFIX));
}

function isHealthSegment(segments: string[]): boolean {
  if (segments.length === 0) return true;
  if (
    isFinanceSegment(segments) &&
    segments.every((s) => isFinanceSegment([s]) || s === "email_opt_out")
  ) {
    return false;
  }
  return true;
}

/**
 * Build the full recipient list for a newsletter send.
 * Always skips opted-out emails and invalid addresses.
 */
export async function resolveNewsletterAudience(
  db: Db,
  opts: AudienceResolveOptions
): Promise<NewsletterRecipient[]> {
  const excludeSet = new Set(
    (opts.excludeEmails ?? []).map(normalizeEmail).filter(Boolean)
  );

  let enrolledEmails = new Set<string>();
  if (opts.excludeEnrolled) {
    const enrolledRows = await db
      .select({ email: users.email })
      .from(enrollments)
      .innerJoin(users, eq(users.id, enrollments.userId))
      .where(
        and(
          eq(enrollments.program, "reclaim"),
          inArray(enrollments.status, ["pending", "active", "completed"])
        )
      );
    enrolledEmails = new Set(
      enrolledRows
        .map((r) => (r.email ? normalizeEmail(r.email) : ""))
        .filter(Boolean)
    );
  }

  const map = new Map<string, NewsletterRecipient>();

  const add = (
    emailRaw: string | null | undefined,
    name: string | null | undefined,
    source: string,
    allow: boolean
  ) => {
    if (!allow || !emailRaw) return;
    const email = normalizeEmail(emailRaw);
    if (!EMAIL_RE.test(email)) return;
    if (excludeSet.has(email)) return;
    if (opts.excludeEnrolled && enrolledEmails.has(email)) return;
    if (map.has(email)) {
      const existing = map.get(email)!;
      const next = firstNameFrom(name, email);
      if (
        existing.firstName.toLowerCase() === email.split("@")[0].toLowerCase() &&
        name?.trim()
      ) {
        existing.firstName = next;
      }
      return;
    }
    map.set(email, {
      email,
      firstName: firstNameFrom(name, email),
      source,
    });
  };

  const [allSubs, allFpu, allLeads, allUsers] = await Promise.all([
    db.select().from(subscribers),
    db.select().from(fpuLeads),
    db.select().from(leads),
    db
      .select({ email: users.email, name: users.name, role: users.role })
      .from(users)
      .where(and(isNotNull(users.email), ne(users.email, ""))),
  ]);

  const group = opts.audienceGroup;

  for (const sub of allSubs) {
    if (isEmailOptedOut(sub.segments)) continue;
    const segs = parseSegments(sub.segments);
    const name =
      [sub.firstName, sub.lastName].filter(Boolean).join(" ") || sub.firstName;

    if (group === "all") {
      add(sub.email, name, "subscriber", true);
    } else if (group === "finance") {
      add(sub.email, name, "subscriber:finance", isFinanceSegment(segs));
    } else if (group === "snack_hack") {
      add(sub.email, name, "subscriber:snack_hack", isSnackHackSegment(segs));
    } else if (group === "real_food_reset") {
      add(sub.email, name, "subscriber:real_food_reset", isRealFoodResetSegment(segs));
    } else if (group === "gift_calendar") {
      add(sub.email, name, "subscriber:gift_calendar", isGiftCalendarSegment(segs));
    } else {
      add(sub.email, name, "subscriber:health", isHealthSegment(segs));
    }
  }

  // FPU leads → finance (+ all)
  if (group === "finance" || group === "all") {
    for (const f of allFpu) {
      add(f.email, f.name, "fpu_lead", true);
    }
  }

  // Discovery leads → health (+ all), not snack_hack-only
  if (group === "health" || group === "all") {
    for (const lead of allLeads) {
      add(lead.email, lead.name, "lead", true);
    }
  }

  // Platform users → health / all
  if (group === "health" || group === "all") {
    for (const u of allUsers) {
      if (u.role === "admin") continue;
      add(u.email, u.name, "user", true);
    }
  }

  return Array.from(map.values()).sort((a, b) => a.email.localeCompare(b.email));
}

export async function countNewsletterAudience(
  db: Db,
  opts: AudienceResolveOptions
): Promise<{ total: number; sample: NewsletterRecipient[] }> {
  const recipients = await resolveNewsletterAudience(db, opts);
  return {
    total: recipients.length,
    sample: recipients.slice(0, 8),
  };
}

/** List people on the finance newsletter list (segment + FPU leads). */
export async function listFinanceContacts(db: Db): Promise<
  { email: string; firstName: string; source: string; canRemove: boolean }[]
> {
  const rows = await resolveNewsletterAudience(db, {
    audienceGroup: "finance",
    excludeEnrolled: false,
    excludeEmails: [],
  });
  return rows.map((r) => ({
    email: r.email,
    firstName: r.firstName,
    source: r.source,
    // Manual newsletter_finance segment contacts can be removed; fpu leads stay
    canRemove: r.source === "subscriber:finance",
  }));
}

/** Add email to finance list via subscribers.newsletter_finance segment. */
export async function addFinanceContact(
  db: Db,
  emailRaw: string,
  firstName?: string
): Promise<{ email: string; created: boolean; alreadyOnList: boolean }> {
  const email = normalizeEmail(emailRaw);
  if (!EMAIL_RE.test(email)) throw new Error("Invalid email");

  const [existing] = await db
    .select()
    .from(subscribers)
    .where(eq(subscribers.email, email))
    .limit(1);

  if (existing) {
    const segs = parseSegments(existing.segments);
    const alreadyOnList = segs.includes(NEWSLETTER_FINANCE_SEGMENT);
    if (!alreadyOnList) {
      segs.push(NEWSLETTER_FINANCE_SEGMENT);
      await db
        .update(subscribers)
        .set({
          segments: JSON.stringify(segs),
          firstName: firstName?.trim() || existing.firstName,
          updatedAt: new Date(),
        })
        .where(eq(subscribers.id, existing.id));
    } else if (firstName?.trim() && !existing.firstName) {
      await db
        .update(subscribers)
        .set({ firstName: firstName.trim(), updatedAt: new Date() })
        .where(eq(subscribers.id, existing.id));
    }
    return { email, created: false, alreadyOnList };
  }

  await db.insert(subscribers).values({
    email,
    firstName: firstName?.trim() || firstNameFrom(null, email),
    segments: JSON.stringify([NEWSLETTER_FINANCE_SEGMENT]),
  });
  return { email, created: true, alreadyOnList: false };
}

export async function bulkAddFinanceContacts(
  db: Db,
  contacts: { email: string; firstName?: string }[]
): Promise<{
  added: number;
  alreadyOnList: number;
  failed: number;
  errors: string[];
}> {
  let added = 0;
  let alreadyOnList = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const c of contacts) {
    try {
      const result = await addFinanceContact(db, c.email, c.firstName);
      if (result.alreadyOnList) alreadyOnList++;
      else added++;
    } catch (e) {
      failed++;
      if (errors.length < 10) {
        errors.push(
          `${c.email}: ${e instanceof Error ? e.message : "failed"}`
        );
      }
    }
  }

  return { added, alreadyOnList, failed, errors };
}

/** Remove newsletter_finance segment (does not delete FPU site leads). */
export async function removeFinanceContact(db: Db, emailRaw: string): Promise<void> {
  const email = normalizeEmail(emailRaw);
  const [existing] = await db
    .select()
    .from(subscribers)
    .where(eq(subscribers.email, email))
    .limit(1);
  if (!existing) return;
  const segs = parseSegments(existing.segments).filter(
    (s) => s !== NEWSLETTER_FINANCE_SEGMENT
  );
  await db
    .update(subscribers)
    .set({ segments: JSON.stringify(segs), updatedAt: new Date() })
    .where(eq(subscribers.id, existing.id));
}

/**
 * Put a gift calendar signup on the newsletter list, tagged with the
 * campaign's segment. Same subscriber row every freebie uses, so the person
 * is in Health and Everyone too. Existing segments are kept, so anyone who
 * unsubscribed stays unsubscribed.
 */
export async function addGiftCalendarSubscriber(
  db: Db,
  data: { email: string; firstName?: string | null; campaignSlug: string }
): Promise<{ created: boolean; tagged: boolean }> {
  const email = normalizeEmail(data.email);
  if (!EMAIL_RE.test(email)) return { created: false, tagged: false };
  const segment = giftCalendarSegment(data.campaignSlug);
  const firstName = data.firstName?.trim() || null;

  const [existing] = await db
    .select()
    .from(subscribers)
    .where(eq(subscribers.email, email))
    .limit(1);

  if (existing) {
    const segs = parseSegments(existing.segments);
    const needsTag = !segs.includes(segment);
    const needsName = !existing.firstName && !!firstName;
    if (!needsTag && !needsName) return { created: false, tagged: false };
    if (needsTag) segs.push(segment);
    await db
      .update(subscribers)
      .set({
        segments: JSON.stringify(segs),
        ...(needsName ? { firstName } : {}),
        updatedAt: new Date(),
      })
      .where(eq(subscribers.id, existing.id));
    return { created: false, tagged: needsTag };
  }

  try {
    await db.insert(subscribers).values({
      email,
      firstName,
      segments: JSON.stringify([segment]),
    });
    return { created: true, tagged: true };
  } catch (err) {
    // Two signups racing for the same email: the other insert won, so tag that row.
    const text = String((err as { code?: string })?.code ?? "") + String(err);
    if (!text.includes("ER_DUP_ENTRY") && !text.includes("Duplicate entry")) throw err;
    return addGiftCalendarSubscriber(db, data);
  }
}

/**
 * Make sure every gift calendar signup so far is on the newsletter list.
 * Idempotent, so it is safe to run on every boot.
 */
export async function syncGiftCalendarSignupsToNewsletter(
  db: Db
): Promise<{ checked: number; created: number; tagged: number; failed: number }> {
  const rows = await db
    .select({
      email: seasonalCampaignSignups.email,
      firstName: seasonalCampaignSignups.firstName,
      slug: seasonalCampaigns.slug,
    })
    .from(seasonalCampaignSignups)
    .innerJoin(seasonalCampaigns, eq(seasonalCampaigns.id, seasonalCampaignSignups.campaignId));

  let created = 0;
  let tagged = 0;
  let failed = 0;
  for (const row of rows) {
    try {
      const result = await addGiftCalendarSubscriber(db, {
        email: row.email,
        firstName: row.firstName,
        campaignSlug: row.slug,
      });
      if (result.created) created++;
      else if (result.tagged) tagged++;
    } catch (err) {
      failed++;
      if (failed <= 3) console.error("[Newsletter] gift calendar sync failed for a signup:", err);
    }
  }
  return { checked: rows.length, created, tagged, failed };
}
