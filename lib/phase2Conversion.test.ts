import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const homeClient = readFileSync(new URL("../app/HomeClient.tsx", import.meta.url), "utf8");
const siteNav = readFileSync(new URL("../components/SiteNav.tsx", import.meta.url), "utf8");
const siteFooter = readFileSync(new URL("../components/SiteFooter.tsx", import.meta.url), "utf8");
const bookClient = readFileSync(new URL("../app/book/BookClient.tsx", import.meta.url), "utf8");
const providers = readFileSync(new URL("../app/providers.tsx", import.meta.url), "utf8");

describe("phase 2 conversion fixes", () => {
  it("adds a mobile-only homepage hero CTA to /book", () => {
    expect(homeClient).toContain("Book a Free Reset Call");
    expect(homeClient).toContain('href="/book"');
    expect(homeClient).toMatch(/md:hidden[\s\S]*Book a Free Reset Call/);
    expect(homeClient).toContain("#305927");
    expect(homeClient).toContain("#ca9c4e");
    expect(homeClient).toContain("#c47a6a");
  });

  it("keeps FPU and Unicity out of the primary nav and reachable from the footer", () => {
    expect(siteNav).not.toContain("/financial-peace");
    expect(siteNav).not.toContain("/unicity");
    expect(siteNav).not.toContain('label: "FPU"');
    expect(siteNav).not.toContain('label: "Unicity"');
    expect(siteFooter).toContain('href: "/financial-peace"');
    expect(siteFooter).toContain("Financial Peace University");
    expect(siteFooter).toContain('href: "/unicity"');
  });

  it("gives the booking calendar a tall mobile iframe and keeps intro copy on the page", () => {
    expect(bookClient).toContain("What to expect");
    expect(bookClient).toContain("Lee Anne");
    expect(bookClient).toContain("BOOK_INTRO");
    expect(bookClient).toMatch(/h-\[1120px\]/);
    expect(bookClient).toContain('scrolling="yes"');
    expect(bookClient).toContain("Open the calendar in a new tab");
    expect(providers).toContain("isBookRoute");
  });
});
