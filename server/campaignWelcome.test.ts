import { describe, expect, it } from "vitest";
import type { CampaignDayRow, CampaignRow } from "@shared/campaigns";
import { getCampaignWelcomeEmail } from "./emails/campaignWelcome";
import { CHRISTMAS_2026_SEED } from "./campaignSeed";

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
const days: CampaignDayRow[] = CHRISTMAS_2026_SEED.days.map((d, i) => ({ id: i + 1, campaignId: 1, imageUrl: null, ...d }));

describe("gift calendar welcome email", () => {
  it("before Day 1: says when the first gift opens and links the calendar and the app", () => {
    const e = getCampaignWelcomeEmail({ firstName: "Jen", campaign, days, now: new Date("2026-12-13T03:00:00Z") });
    expect(e.subject).toBe("Your 12 Days of Christmas calendar is ready 🎁");
    expect(e.html).toContain("Monday, December 14");
    expect(e.html).toContain("https://mindandbodyresetcoach.com/12-days-of-christmas");
    expect(e.html).toContain("apps.apple.com");
    expect(e.html).toContain("Christmas Day");
    expect(e.html).toContain("Jen");
    expect(e.text).toContain("Day 1 is all about pie");
  });

  it("during the event: today's gift is already open", () => {
    const e = getCampaignWelcomeEmail({ firstName: null, campaign, days, now: new Date("2026-12-17T18:00:00Z") });
    expect(e.html).toContain("Today's gift is already open");
    expect(e.html).not.toContain("all about pie");
    expect(e.text.startsWith("Hi friend,")).toBe(true);
  });

  it("never mentions the Christmas Day bonus", () => {
    for (const now of ["2026-12-13T03:00:00Z", "2026-12-20T18:00:00Z", "2026-12-25T18:00:00Z"]) {
      const e = getCampaignWelcomeEmail({ campaign, days, now: new Date(now) });
      expect(`${e.subject} ${e.html} ${e.text}`.toLowerCase()).not.toMatch(/surprise|bonus|recipe bundle/);
    }
  });
});
