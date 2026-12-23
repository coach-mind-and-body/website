import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const bookClient = readFileSync(new URL("../app/book/BookClient.tsx", import.meta.url), "utf8");

function iframeMarkup(source: string) {
  const match = source.match(/<iframe\b[\s\S]*?\/>/);
  expect(match, "BookClient should render the discovery-call iframe").not.toBeNull();
  return match![0];
}

describe("book page conversion tracking", () => {
  it("does not fire Schedule, Lead, or generate_lead when BookClient or the calendar iframe loads", () => {
    const iframe = iframeMarkup(bookClient);

    // iframe onLoad used to call markCalendarEngaged as soon as Google Calendar painted.
    expect(iframe).not.toMatch(/\bonLoad\b/);
    expect(bookClient).not.toMatch(/onLoad=\{markCalendarEngaged\}/);
    expect(bookClient).not.toMatch(/<iframe[\s\S]*onLoad/);

    // Loading the page may still record ViewContent; conversion events stay off the load path.
    expect(bookClient).toContain("trackViewContent");
    expect(bookClient).toMatch(/onClick=\{markCalendarEngaged\}/);
  });
});
