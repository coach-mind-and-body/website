import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const unpaidHub = {
  paid: false,
  startDate: "2027-01-18",
  challengeRange: "January 18–22",
  priceUsd: 9.99,
  rampJoined: false,
  joinMyths: [{ dayNumber: 1, myth: "I just need more protein" }],
  programName: "6 Habits in 6 Weeks",
  programOffer: { kind: "list" as const, priceLabel: "$1,200", deadlineLabel: null },
};

vi.mock("@/lib/trpc", () => ({
  trpc: {
    challengeHub: {
      state: {
        useQuery: () => ({
          data: unpaidHub,
          isLoading: false,
          error: null,
          refetch: async () => undefined,
        }),
      },
    },
  },
}));

function visibleText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

describe("compact join cards and exclusive offer views", () => {
  it("shows a tappable button on each compact card", async () => {
    const { ChallengeHomePrompts } = await import("../components/habit/BellyResetHub");
    const html = renderToStaticMarkup(
      createElement(ChallengeHomePrompts, {
        userId: 42,
        audience: "join",
        onOpen: () => undefined,
      })
    );
    const text = visibleText(html);
    expect(text).toContain("The 5-Day Belly Reset");
    expect(text).toContain("Join the challenge");
    expect(text).toContain("6 Habits in 6 Weeks");
    expect(text).toContain("Learn more");
    expect(html).toContain('data-join-card="The 5-Day Belly Reset"');
    expect(html).toContain('data-join-card="6 Habits in 6 Weeks"');
  });

  it("opens only the Belly Reset join view for that offer", async () => {
    const { BellyJoinView } = await import("../components/habit/BellyResetHub");
    const html = renderToStaticMarkup(
      createElement(BellyJoinView, {
        data: unpaidHub,
        joining: false,
        onJoinChallenge: () => undefined,
        onJoinRamp: () => undefined,
      })
    );
    const text = visibleText(html);
    expect(html).toContain('data-join-view="belly-reset"');
    expect(text).toContain("The 5-Day Belly Reset");
    expect(text).toContain("January 18–22");
    expect(text).toContain("$9.99");
    expect(text).toContain("I just need more protein");
    expect(text).toContain("Join now to unlock");
    expect(text).toContain("Begin the two gentle weeks first");
    expect(text).toContain("Join the 5-Day Belly Reset, $9.99");
    expect(text).not.toContain("6 Habits in 6 Weeks");
    expect(text).not.toContain("Join 6 Habits in 6 Weeks");
    expect(text).not.toContain("Book a free call");
    expect(text.toLowerCase()).not.toContain("reclaim");
  });

  it("opens only the 6 Habits in 6 Weeks view for that offer", async () => {
    const { ProgramJoinView } = await import("../components/habit/BellyResetHub");
    const html = renderToStaticMarkup(
      createElement(ProgramJoinView, {
        data: unpaidHub,
        joining: false,
        onJoinProgram: () => undefined,
      })
    );
    const text = visibleText(html);
    expect(html).toContain('data-join-view="six-habits"');
    expect(text).toContain("6 Habits in 6 Weeks");
    expect(text).toContain("Six weeks of one-on-one coaching to build the habits you want to keep.");
    expect(text).toContain("$1,200");
    expect(text).toContain("Week 1: Discovery & Reset Foundation");
    expect(text).not.toContain("The 6 habits (and the work underneath)");
    expect(text).toContain("Lee Anne Chapman and Sara Graham");
    expect(text).toContain("Join 6 Habits in 6 Weeks");
    expect(text).toContain("Book a free call");
    expect(html).toContain('href="/book"');
    expect(text).not.toContain("The 5-Day Belly Reset");
    expect(text).not.toContain("Join now to unlock");
    expect(text).not.toContain("Begin the two gentle weeks first");
    expect(text).not.toContain("$9.99");
    expect(text.toLowerCase()).not.toContain("reclaim");
  });

  it("shows the private Kickstart price and deadline when that invitation is valid", async () => {
    const { ProgramJoinView } = await import("../components/habit/BellyResetHub");
    const html = renderToStaticMarkup(
      createElement(ProgramJoinView, {
        data: {
          programOffer: {
            kind: "kickstart",
            priceLabel: "$597",
            listPriceLabel: "$1,200",
            deadlineLabel: "Friday, January 29 at 11:59 PM Mountain",
            challengePriceCopy: "Challenge price, ends Jan 29",
            gentleDeadline: "This challenge price stays open through Friday, January 29 at 11:59 PM Mountain.",
          },
        },
        joining: false,
        onJoinProgram: () => undefined,
      })
    );
    const text = visibleText(html);
    expect(text).toContain("$597");
    expect(text).toContain("$1,200");
    expect(text).toContain("Challenge price, ends Jan 29");
    expect(text).toContain("Friday, January 29 at 11:59 PM Mountain");
    expect(html).toContain("line-through");
  });
});
