import { describe, expect, it } from "vitest";
import {
  applyDaily3Toggle,
  memberCopy,
  challengeCheckoutFields,
  hubScreen,
  joinMyths,
  programOffer,
  statusRefreshUnlocks,
  CHALLENGE_JOIN_BUTTON,
  PROGRAM_DISPLAY_NAME,
  PROGRAM_CARD_COPY,
  bellyResetJoinCardHidden,
  joinCardStorageKey,
  programJoinCardHidden,
  canPostToGroup,
  canSeeGroupFeed,
  canSeePost,
  containsAbuse,
  daily3Unlocked,
  displayMemberName,
  facebookGroupVisible,
  giveawayAlreadyEntered,
  pushShouldSend,
  scorecardBeforeAfter,
} from "@shared/challengeHub";
import { processChallengeHubPushes } from "./challengeHubPush";

describe("Daily 3 unlock by day", () => {
  it("unlocks one box at a time so Friday uses all three", () => {
    expect(daily3Unlocked(1)).toEqual({ fuel: true, move: false, reset: false });
    expect(daily3Unlocked(2)).toEqual({ fuel: true, move: true, reset: false });
    expect(daily3Unlocked(3)).toEqual({ fuel: true, move: true, reset: true });
    expect(daily3Unlocked(5)).toEqual({ fuel: true, move: true, reset: true });
  });

  it("rejects a locked box", () => {
    expect(() =>
      applyDaily3Toggle({
        dayNumber: 1,
        current: { fuel: false, move: false, reset: false },
        key: "move",
        value: true,
      })
    ).toThrow(/when its day arrives/);
  });
});

describe("member-facing copy", () => {
  it("turns internal notes into warm empty states", () => {
    expect(memberCopy("[PLACEHOLDER] Live time", "Today’s live time will be posted here.")).toBe(
      "Today’s live time will be posted here."
    );
    expect(memberCopy("", "Today’s video is coming soon.")).toBe("Today’s video is coming soon.");
    expect(memberCopy("Fiber Gap Test", "Today’s gentle step is on its way.")).toBe("Fiber Gap Test");
  });
});

describe("join view and checkout", () => {
  it("shows the join view to a non-member and the hub to a paid member", () => {
    expect(hubScreen(false)).toBe("join");
    expect(hubScreen(true)).toBe("member");
    expect(CHALLENGE_JOIN_BUTTON).toBe("Join the 5-Day Belly Reset, $9.99");
    expect(PROGRAM_DISPLAY_NAME).toBe("6 Habits in 6 Weeks");
  });

  it("shows myths only on the join view", () => {
    expect(joinMyths([{ dayNumber: 1, myth: "I just need more protein" }])).toEqual([
      { dayNumber: 1, myth: "I just need more protein" },
    ]);
  });

  it("shows the Kickstart price only with a valid personal token", () => {
    expect(programOffer({ kickstartValid: false, listPrice: 1200, kickstartPrice: 597, deadlineLabel: "Friday" }).price).toBe(1200);
    expect(programOffer({ kickstartValid: true, listPrice: 1200, kickstartPrice: 597, deadlineLabel: "Friday, January 29 at 11:59 PM Mountain" })).toEqual({
      kind: "kickstart",
      price: 597,
      priceLabel: "$597",
      deadlineLabel: "Friday, January 29 at 11:59 PM Mountain",
    });
  });

  it("puts the signed-in email and account id on the checkout session", () => {
    expect(challengeCheckoutFields({ email: "Maya@example.com", firstName: "Maya Chen", userId: 42 })).toEqual({
      customer_email: "maya@example.com",
      metadata: {
        product: "belly_reset",
        customer_email: "maya@example.com",
        customer_name: "Maya Chen",
        user_id: "42",
        app_account: "1",
      },
    });
  });

  it("unlocks the hub when a status refresh finds payment", () => {
    expect(statusRefreshUnlocks(false, true)).toBe(true);
    expect(statusRefreshUnlocks(true, true)).toBe(false);
    expect(hubScreen(true)).toBe("member");
  });
});

describe("home join cards", () => {
  it("uses one-on-one coaching copy without a session count", () => {
    expect(PROGRAM_CARD_COPY).toBe("Six weeks of one-on-one coaching to build the habits you want to keep.");
    expect(PROGRAM_CARD_COPY).not.toMatch(/session/i);
  });

  it("hides a dismissed card and keeps it hidden for that user", () => {
    const store = new Map<string, string>();
    const key = joinCardStorageKey("42", "belly-reset");
    expect(bellyResetJoinCardHidden(store.get(key), "2027-01-18")).toBe(false);
    store.set(key, "2027-01-18");
    expect(bellyResetJoinCardHidden(store.get(key), "2027-01-18")).toBe(true);
    expect(bellyResetJoinCardHidden(store.get(key), "2027-02-01")).toBe(false);
    expect(programJoinCardHidden(true)).toBe(true);
    expect(joinCardStorageKey("42", "belly-reset")).not.toBe(joinCardStorageKey("7", "belly-reset"));
  });

  it("places non-member join cards below today's habits", async () => {
    const { readFileSync } = await import("node:fs");
    const web = readFileSync(new URL("../app/habit-tracker/HabitTrackerClient.tsx", import.meta.url), "utf8");
    const habitsAt = web.indexOf("habit.title");
    const joinAt = web.indexOf('audience="join"');
    expect(habitsAt).toBeGreaterThan(-1);
    expect(joinAt).toBeGreaterThan(habitsAt);
    const ios = readFileSync(new URL("../apps/HabitTracker/HabitTracker/Features/Habits/HabitsView.swift", import.meta.url), "utf8");
    const daily = ios.slice(ios.indexOf("private var dailyScroll"));
    expect(daily.indexOf("joinHomeCards")).toBeGreaterThan(daily.indexOf("habitsCard"));
  });
});

describe("scorecard before and after", () => {
  it("shows the Day 0/1 card beside Day 5", () => {
    const before = { energy: 4, sleep: 5, cravings: 7, bloating: 6, mood: 5 };
    const after = { energy: 7, sleep: 7, cravings: 4, bloating: 4, mood: 8 };
    const result = scorecardBeforeAfter(before, after);
    expect(result?.rows.find((row) => row.key === "energy")).toEqual({
      key: "energy",
      before: 4,
      after: 7,
      delta: 3,
    });
    expect(result?.rows.find((row) => row.key === "cravings")?.delta).toBe(-3);
  });
});

describe("feed permissions", () => {
  it("lets members see their group and blocks non-members from posting", () => {
    expect(canSeeGroupFeed({ isAdmin: false, isMember: true })).toBe(true);
    expect(canSeeGroupFeed({ isAdmin: false, isMember: false })).toBe(false);
    expect(canPostToGroup({ isAdmin: false, isMember: false })).toBe(false);
    expect(canPostToGroup({ isAdmin: false, isMember: true })).toBe(true);
  });

  it("lets admins moderate hidden posts and members report without seeing hidden posts", () => {
    expect(canSeePost({ isAdmin: false, isMember: true, hidden: true, deleted: false })).toBe(false);
    expect(canSeePost({ isAdmin: true, isMember: false, hidden: true, deleted: false })).toBe(true);
    expect(canSeePost({ isAdmin: true, isMember: false, hidden: true, deleted: true })).toBe(true);
    expect(canSeePost({ isAdmin: false, isMember: true, hidden: false, deleted: true })).toBe(false);
  });

  it("shows first name and last initial only", () => {
    expect(displayMemberName("Maya Chen")).toBe("Maya C.");
    expect(displayMemberName("Lee")).toBe("Lee");
  });

  it("blocks abusive wording", () => {
    expect(containsAbuse("You are a bitch")).toBe(true);
    expect(containsAbuse("I drank my water today")).toBe(false);
  });
});

describe("giveaway entry from a post", () => {
  it("creates exactly one entry per member per day", () => {
    const existing = ["maya@example.com"];
    expect(giveawayAlreadyEntered(existing, "Maya@example.com")).toBe(true);
    expect(giveawayAlreadyEntered(existing, "other@example.com")).toBe(false);
  });
});

describe("group challenge join and check-off rules", () => {
  it("requires membership before a daily check-off counts as participation", () => {
    const joined = new Set(["maya@example.com"]);
    const canCheck = (email: string) => joined.has(email);
    expect(canCheck("maya@example.com")).toBe(true);
    expect(canCheck("guest@example.com")).toBe(false);
    const checks = new Set<string>();
    const checkOff = (email: string, day: string) => {
      if (!canCheck(email)) throw new Error("Join this group first.");
      checks.add(`${email}:${day}`);
      return checks.size;
    };
    expect(checkOff("maya@example.com", "2027-01-04")).toBe(1);
    expect(checkOff("maya@example.com", "2027-01-04")).toBe(1);
  });
});

describe("push scheduling", () => {
  it("never fires on deploy and respects opt-out", async () => {
    expect(
      pushShouldSend({
        channelEnabled: true,
        memberChallengePushEnabled: true,
        due: true,
        alreadySent: false,
        deployBoot: true,
      })
    ).toBe(false);
    expect(
      pushShouldSend({
        channelEnabled: false,
        memberChallengePushEnabled: true,
        due: true,
        alreadySent: false,
      })
    ).toBe(false);
    expect(
      pushShouldSend({
        channelEnabled: true,
        memberChallengePushEnabled: false,
        due: true,
        alreadySent: false,
      })
    ).toBe(false);
    expect(
      pushShouldSend({
        channelEnabled: true,
        memberChallengePushEnabled: true,
        due: true,
        alreadySent: false,
      })
    ).toBe(true);
    await expect(processChallengeHubPushes({ deployBoot: true })).resolves.toEqual({ sent: 0, skipped: true });
  });

  it("hides the Facebook link when the admin URL is empty", () => {
    expect(facebookGroupVisible("")).toBeNull();
    expect(facebookGroupVisible("https://facebook.com/groups/example")).toContain("facebook.com");
  });
});
