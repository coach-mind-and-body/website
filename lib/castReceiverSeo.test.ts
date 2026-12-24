import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("cast receiver indexing", () => {
  it("keeps /cast/receiver out of the sitemap and robots SEO files", () => {
    const sitemap = readFileSync("app/sitemap.xml/route.ts", "utf8");
    const robots = readFileSync("public/robots.txt", "utf8");
    expect(sitemap).not.toContain("/cast/receiver");
    expect(robots).not.toContain("/cast/receiver");
  });

  it("noindexes the receiver page itself", () => {
    const source = readFileSync("app/cast/receiver/page.tsx", "utf8");
    expect(source).toContain("noindexWithoutInheritedCanonical");
  });
});
