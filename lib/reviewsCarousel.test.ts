import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ReviewsCarousel, {
  activeSlideFromOffsets,
  carouselEdges,
  quoteNeedsToggle,
  scrollBehaviorForMotion,
  scrollDestination,
  type ClientStory,
} from "@/components/ReviewsCarousel";

const stories: ClientStory[] = [
  {
    name: "Chrissy O.",
    date: "12/3/2025",
    initial: "C",
    title: "One",
    quote: "Short quote.",
  },
  {
    name: "Nicole L.",
    date: "1/28/2026",
    initial: "N",
    title: "Two",
    quote: "Short quote.",
  },
  {
    name: "Sherylee",
    date: "2/11/2026",
    initial: "S",
    title: "Three",
    quote: "Short quote.",
  },
  {
    name: "Marianne",
    date: "8/7/2026",
    initial: "M",
    title: "Four",
    quote: "Short quote.",
  },
  {
    name: "Sara Giles",
    date: "",
    initial: "S",
    title: "Five",
    quote: "Short quote.",
  },
  {
    name: "Isabel Darwin",
    date: "",
    initial: "I",
    title: "Six",
    quote: "A much longer quote that would clamp in a real layout. ".repeat(12),
  },
  {
    name: "Audrey Schnell",
    date: "",
    initial: "A",
    title: "Seven",
    quote: "Rare.",
  },
];

function buttonTag(html: string, label: string) {
  const match = html.match(
    new RegExp(`<button\\b[^>]*aria-label="${label}"[^>]*>`)
  );
  expect(match, label).not.toBeNull();
  return match![0];
}

function isDisabled(tag: string) {
  return /\sdisabled(?:=""|=|[\s>])/.test(tag);
}

describe("reviews carousel state", () => {
  it("disables the previous control at the start and the next control at the end", () => {
    expect(carouselEdges(0, 900, 2100)).toEqual({
      prevDisabled: true,
      nextDisabled: false,
    });
    expect(carouselEdges(600, 900, 2100)).toEqual({
      prevDisabled: false,
      nextDisabled: false,
    });
    expect(carouselEdges(1200, 900, 2100)).toEqual({
      prevDisabled: false,
      nextDisabled: true,
    });
    expect(carouselEdges(4, 900, 2100).prevDisabled).toBe(true);
    expect(scrollDestination(4, 1200)).toBe(0);
    expect(scrollDestination(1194, 1200)).toBe(1200);
    expect(scrollDestination(371, 1200)).toBe(371);
  });

  it("tracks the slide that has snapped to the left edge", () => {
    const offsets = [0, 300, 600, 900, 1200, 1500, 1800];
    expect(activeSlideFromOffsets(0, offsets)).toBe(0);
    expect(activeSlideFromOffsets(300, offsets)).toBe(1);
    expect(activeSlideFromOffsets(292, offsets)).toBe(1);
    expect(activeSlideFromOffsets(1200, offsets)).toBe(4);
    expect(offsets).toHaveLength(7);
  });

  it("asks for a read-more toggle only when the quote is actually clamped", () => {
    expect(quoteNeedsToggle(120, 96)).toBe(true);
    expect(quoteNeedsToggle(97, 96)).toBe(false);
    expect(quoteNeedsToggle(96, 96)).toBe(false);
    expect(quoteNeedsToggle(40, 96)).toBe(false);
  });

  it("scrolls instantly when reduced motion is requested", () => {
    expect(scrollBehaviorForMotion(true)).toBe("auto");
    expect(scrollBehaviorForMotion(false)).toBe("smooth");
  });
});

describe("reviews carousel server markup", () => {
  const html = renderToStaticMarkup(
    createElement(ReviewsCarousel, { reviews: stories })
  );

  it("renders every story in the initial HTML", () => {
    for (const story of stories) {
      expect(html).toContain(story.name);
      expect(html).toContain(story.quote.slice(0, 24));
    }
    expect(html).not.toContain("Read more");
    expect(html).not.toContain("Show less");
  });

  it("exposes a carousel of 7 slides with working controls", () => {
    expect(html).toContain('aria-roledescription="carousel"');
    expect(html).toContain('aria-label="Client stories"');
    expect(html.match(/aria-roledescription="slide"/g)).toHaveLength(7);
    expect(html).toContain('aria-label="1 of 7"');
    expect(html).toContain('aria-label="7 of 7"');
    expect(html.match(/Show story \d+ of 7/g)).toHaveLength(7);
    expect(html).toContain("snap-x");
    expect(html).toContain("snap-mandatory");
    expect(html).toContain("overflow-x-auto");
    expect(html).toContain("line-clamp-6");
    expect(isDisabled(buttonTag(html, "Previous client story"))).toBe(true);
    expect(isDisabled(buttonTag(html, "Next client story"))).toBe(false);
  });
});
