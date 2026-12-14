import { describe, expect, it } from "vitest";
import {
  buildDayViews,
  buildReminderIcs,
  campaignStatus,
  googleCalendarUrl,
  reminderPlan,
  dayUnlockAt,
  isInAppWindow,
  type CampaignDayRow,
  type CampaignRow,
} from "@shared/campaigns";
import { calendarFor, giftFileName, signGiftLink, verifyGiftLink, signSignupCookie, verifySignupCookie } from "./campaigns";
import { CHRISTMAS_2026_SEED } from "./campaignSeed";

const SECRET = "test-secret";

const campaign: CampaignRow = {
  id: 1,
  slug: CHRISTMAS_2026_SEED.slug,
  title: CHRISTMAS_2026_SEED.title,
  subtitle: CHRISTMAS_2026_SEED.subtitle,
  theme: "christmas",
  startDate: "2026-12-14",
  timezone: "America/Denver",
  isActive: true,
};

const days: CampaignDayRow[] = CHRISTMAS_2026_SEED.days.map((d, i) => ({
  id: i + 1,
  campaignId: 1,
  imageUrl: null,
  ...d,
}));

const view = (now: Date, signedUp = true) =>
  buildDayViews(campaign, days, { now, signedUp, privateGiftLink: (day) => signGiftLink(SECRET, day.id, 42, now) });

/** Everything a locked door is allowed to carry. */
const LOCKED_KEYS = ["dayNumber", "isBonus", "teaser", "unlockAt", "unlocked"];

describe("campaign unlock times", () => {
  it("Day 1 opens at 12:00 AM Mountain on Dec 14 and Day 12 at 12:00 AM on Dec 25", () => {
    expect(dayUnlockAt(campaign, 1).toISOString()).toBe("2026-12-14T07:00:00.000Z");
    expect(dayUnlockAt(campaign, 12).toISOString()).toBe("2026-12-25T07:00:00.000Z");
  });

  it("handles daylight saving time for spring campaigns", () => {
    const easter = { ...campaign, startDate: "2027-03-14" }; // DST starts 2027-03-14 in Denver
    expect(dayUnlockAt(easter, 1).toISOString()).toBe("2027-03-14T07:00:00.000Z");
    expect(dayUnlockAt(easter, 2).toISOString()).toBe("2027-03-15T06:00:00.000Z");
  });

  it("is upcoming, live, then ended", () => {
    expect(campaignStatus(campaign, 12, new Date("2026-12-14T06:59:59Z"))).toBe("upcoming");
    expect(campaignStatus(campaign, 12, new Date("2026-12-20T12:00:00Z"))).toBe("live");
    expect(campaignStatus(campaign, 12, new Date("2026-12-26T07:00:00Z"))).toBe("ended");
  });
});

describe("locked gift content never leaves the server", () => {
  it("does not return Day 3's gift one second before it unlocks, and does right after", () => {
    const before = view(new Date("2026-12-16T06:59:59Z")).find((d) => d.dayNumber === 3 && !d.isBonus)!;
    expect(before.unlocked).toBe(false);
    expect(Object.keys(before).sort()).toEqual(LOCKED_KEYS);
    const json = JSON.stringify(before);
    expect(json).not.toContain("Joy Snacks");
    expect(json).not.toContain(".pdf");
    expect(json).not.toContain("campaign-gift");

    const after = view(new Date("2026-12-16T07:00:00Z")).find((d) => d.dayNumber === 3 && !d.isBonus)!;
    expect(after.unlocked).toBe(true);
    if (!after.unlocked) throw new Error("expected unlocked");
    expect(after.title).toBe("Joy Snacks");
    expect(after.giftUrl).toMatch(/^\/api\/campaign-gift\?d=3&s=42&/);
  });

  it("never sends a locked recipe body (Day 5 recipes stay hidden until Day 5)", () => {
    const json = JSON.stringify(view(new Date("2026-12-18T06:59:00Z")));
    expect(json).not.toContain("Gingerbread Protein Bites");
    expect(JSON.stringify(view(new Date("2026-12-18T07:00:00Z")))).toContain("Gingerbread Protein Bites");
  });

  it("hides the Day 12 surprise completely (not even a locked door) until it unlocks", () => {
    const dec24 = view(new Date("2026-12-25T06:59:59Z"));
    expect(dec24.some((d) => d.isBonus)).toBe(false);
    expect(dec24).toHaveLength(12);
    expect(JSON.stringify(dec24)).not.toMatch(/Recipe Bundle|Grand Prize/i);

    const christmas = view(new Date("2026-12-25T07:00:00Z"));
    expect(christmas.every((d) => d.unlocked)).toBe(true);
    const bonus = christmas.find((d) => d.isBonus);
    expect(bonus?.unlocked && bonus.title).toBe("Holiday Recipe Bundle");
  });

  it("sends no gift content to someone who has not signed up, even on an open day", () => {
    const visitor = view(new Date("2026-12-30T12:00:00Z"), false);
    expect(visitor.every((d) => !d.unlocked)).toBe(true);
    expect(visitor.some((d) => d.isBonus)).toBe(false);
    expect(visitor.every((d) => Object.keys(d).sort().join() === LOCKED_KEYS.join())).toBe(true);
  });

  it("keeps every day open for signups after the campaign ends", () => {
    const later = view(new Date("2027-02-01T12:00:00Z"));
    expect(later).toHaveLength(13);
    expect(later.every((d) => d.unlocked)).toBe(true);
  });

  it("calendarFor only signs file links for a real signup", () => {
    const now = new Date("2026-12-15T12:00:00Z");
    const anon = calendarFor({ campaign, days }, null, now, SECRET);
    expect(anon.signedUp).toBe(false);
    expect(anon.days.every((d) => !d.unlocked)).toBe(true);
    const member = calendarFor({ campaign, days }, { id: 7, firstName: "Jo" }, now, SECRET);
    expect(member.days.filter((d) => d.unlocked).map((d) => d.dayNumber)).toEqual([1, 2]);
  });
});

describe("signed cookies and gift links", () => {
  it("accepts a valid gift link and rejects tampered or expired ones", () => {
    const now = new Date("2026-12-16T08:00:00Z");
    const link = new URL(signGiftLink(SECRET, 3, 42, now), "https://x.test");
    expect(verifyGiftLink(SECRET, link.searchParams, now)).toEqual({ dayId: 3, signupId: 42 });

    const tampered = new URLSearchParams(link.searchParams);
    tampered.set("d", "4");
    expect(verifyGiftLink(SECRET, tampered, now)).toBeNull();
    expect(verifyGiftLink("other-secret", link.searchParams, now)).toBeNull();
    expect(verifyGiftLink(SECRET, link.searchParams, new Date(now.getTime() + 7 * 3600_000))).toBeNull();
  });

  it("only trusts a signup cookie signed for that campaign", () => {
    const cookie = signSignupCookie(SECRET, 1, 99);
    expect(verifySignupCookie(SECRET, 1, cookie)).toBe(99);
    expect(verifySignupCookie(SECRET, 2, cookie)).toBeNull();
    expect(verifySignupCookie(SECRET, 1, "99.forged")).toBeNull();
    expect(verifySignupCookie("", 1, cookie)).toBeNull();
  });
});

describe("app window", () => {
  it("shows a week before Day 1 and a week after the last day", () => {
    expect(isInAppWindow(campaign, days, new Date("2026-12-06T12:00:00Z"))).toBe(false);
    expect(isInAppWindow(campaign, days, new Date("2026-12-08T12:00:00Z"))).toBe(true);
    expect(isInAppWindow(campaign, days, new Date("2027-01-01T12:00:00Z"))).toBe(true);
    expect(isInAppWindow(campaign, days, new Date("2027-01-03T08:00:00Z"))).toBe(false);
    expect(isInAppWindow({ ...campaign, isActive: false }, days, new Date("2026-12-20T12:00:00Z"))).toBe(false);
  });
});

describe("calendar reminders", () => {
  const data = (now: Date) => ({
    campaign: { ...calendarFor({ campaign, days }, { id: 1, firstName: null }, now, SECRET).campaign },
    days: view(now),
  });

  it("before Day 1: 12 daily reminders starting 7:00 AM Mountain on Dec 14", () => {
    const plan = reminderPlan(data(new Date("2026-12-12T12:00:00Z")))!;
    expect(plan.firstDay).toBe(1);
    expect(plan.count).toBe(12);
    expect(plan.start.toISOString()).toBe("2026-12-14T14:00:00.000Z");
    const ics = buildReminderIcs("12-days-of-christmas", "12 Days of Christmas", "https://x.test/12-days-of-christmas", plan, new Date("2026-12-12T12:00:00Z"));
    expect(ics).toContain("DTSTART:20261214T140000Z");
    expect(ics).toContain("RRULE:FREQ=DAILY;COUNT=12");
    expect(ics).not.toMatch(/bonus|recipe bundle/i);
    expect(googleCalendarUrl("12 Days of Christmas", "https://x.test/p", plan)).toContain("recur=RRULE%3AFREQ%3DDAILY%3BCOUNT%3D12");
  });

  it("mid-campaign: only the days still to come; none after the last day opens", () => {
    const plan = reminderPlan(data(new Date("2026-12-16T19:00:00Z")))!;
    expect(plan.firstDay).toBe(4);
    expect(plan.count).toBe(9);
    expect(reminderPlan(data(new Date("2026-12-25T08:00:00Z")))).toBeNull();
  });
});

describe("gift links end in the file's name", () => {
  const now = new Date("2026-12-14T15:00:00Z");

  it("names each gift from its title and file type", () => {
    const name = (n: number) => giftFileName(days.find((d) => d.dayNumber === n && !d.isBonus)!);
    expect(name(1)).toBe("The-Party-Plate-Map.pdf");
    expect(name(4)).toBe("Just-One-More-Scripts.pdf");
    expect(name(5)).toBe("3-Holiday-Treats-That-Dont-Start-a-Sugar-Spiral.pdf");
    expect(giftFileName({ title: "Anything", giftUrl: null })).toBeUndefined();
    expect(giftFileName({ title: "A link", giftUrl: "https://example.com/watch" })).toBeUndefined();
    expect(giftFileName({ title: null, giftUrl: "private:campaign/abc123.PDF" })).toBe("gift.pdf");
    for (const d of days) {
      const f = giftFileName(d);
      if (f) expect(f).toMatch(/^[A-Za-z0-9-]+\.[a-z0-9]+$/);
    }
  });

  it("a named link still verifies, and the name isn't part of the signature", () => {
    const link = new URL(signGiftLink(SECRET, 3, 42, now, "Joy-Snacks.pdf"), "https://x.test");
    expect(link.pathname).toBe("/api/campaign-gift/Joy-Snacks.pdf");
    expect(verifyGiftLink(SECRET, link.searchParams, now)).toEqual({ dayId: 3, signupId: 42 });
    const unnamed = new URL(signGiftLink(SECRET, 3, 42, now), "https://x.test");
    expect(unnamed.pathname).toBe("/api/campaign-gift");
  });

  it("the calendar hands out named links", () => {
    const cal = calendarFor({ campaign, days }, { id: 42 } as never, new Date("2026-12-14T15:00:00Z"), SECRET);
    const day1 = cal.days.find((d) => d.dayNumber === 1 && !d.isBonus)!;
    if (!day1.unlocked) throw new Error("expected Day 1 open");
    expect(day1.giftUrl).toMatch(/^\/api\/campaign-gift\/The-Party-Plate-Map\.pdf\?d=1&s=42&/);
  });
});
