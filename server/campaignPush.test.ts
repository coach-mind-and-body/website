import { describe, expect, it } from "vitest";
import { campaignDayPath, campaignPushDue, defaultPushText, type CampaignDayRow, type CampaignRow } from "@shared/campaigns";
import { buildApnsBody } from "./apns";
import { campaignPushData } from "./campaignPush";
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
  pushEnabled: true,
};

const days: CampaignDayRow[] = CHRISTMAS_2026_SEED.days.map((d, i) => ({ id: i + 1, campaignId: 1, imageUrl: null, ...d }));

describe("daily gift push", () => {
  it("sends Day 1 at 7 AM Mountain on Dec 14, not before", () => {
    expect(campaignPushDue(campaign, days, new Date("2026-12-14T13:59:00Z"))).toBeNull(); // 6:59 AM MT
    const due = campaignPushDue(campaign, days, new Date("2026-12-14T14:00:00Z")); // 7:00 AM MT
    expect(due?.dayNumber).toBe(1);
    expect(due?.title).toBe("🎁 Day 1 is ready to unwrap");
    expect(due?.body).toContain(days[0].title);
    expect(due?.path).toBe("/12-days-of-christmas/day/1");
  });

  it("still sends a few hours late after a restart, but not in the afternoon", () => {
    expect(campaignPushDue(campaign, days, new Date("2026-12-15T17:30:00Z"))?.dayNumber).toBe(2); // 10:30 AM
    expect(campaignPushDue(campaign, days, new Date("2026-12-15T18:00:00Z"))).toBeNull(); // 11:00 AM
  });

  it("never names the Christmas bonus before Day 12", () => {
    for (let d = 1; d <= 11; d += 1) {
      const at = new Date(Date.UTC(2026, 11, 13 + d, 14, 0));
      const due = campaignPushDue(campaign, days, at);
      expect(due?.dayNumber).toBe(d);
      expect(`${due?.title} ${due?.body}`.toLowerCase()).not.toMatch(/surprise|bonus|recipe bundle/);
    }
    const christmas = campaignPushDue(campaign, days, new Date("2026-12-25T14:00:00Z"));
    expect(christmas?.dayNumber).toBe(12);
    expect(christmas?.title).toContain("Merry Christmas");
    expect(christmas?.body).toContain("surprise");
  });

  it("uses Lee Anne's wording when she sets it, and stays quiet when switched off", () => {
    const custom = days.map((d) => (d.dayNumber === 3 && !d.isBonus ? { ...d, pushMessage: "  Snack time! Your Joy Snacks list is here.  " } : d));
    expect(campaignPushDue(campaign, custom, new Date("2026-12-16T14:05:00Z"))?.body).toBe("Snack time! Your Joy Snacks list is here.");
    expect(campaignPushDue({ ...campaign, pushEnabled: false }, days, new Date("2026-12-16T14:05:00Z"))).toBeNull();
    expect(campaignPushDue({ ...campaign, isActive: false }, days, new Date("2026-12-16T14:05:00Z"))).toBeNull();
    expect(campaignPushDue(campaign, days, new Date("2026-12-26T14:05:00Z"))).toBeNull();
  });

  it("opens the gift calendar on that day when tapped", () => {
    const body = JSON.parse(buildApnsBody({ title: "t", body: "b" }, campaignPushData({ dayNumber: 4, path: campaignDayPath("12-days-of-christmas", 4) })));
    expect(body.tab).toBe("gifts");
    expect(body.giftDay).toBe(4);
    expect(body.url).toBe("/12-days-of-christmas/day/4");
    expect(body.aps.category).toBe("seasonal-gift");
  });

  it("default text for a regular day mentions the campaign", () => {
    expect(defaultPushText(campaign, { dayNumber: 5, title: "3 Holiday Treats" }, 12).body).toBe(
      "3 Holiday Treats. Tap to open today's gift from 12 Days of Christmas."
    );
  });
});
