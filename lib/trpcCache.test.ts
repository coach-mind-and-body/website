import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const route = readFileSync(new URL("../app/api/trpc/[trpc]/route.ts", import.meta.url), "utf8");

describe("tRPC cache headers", () => {
  it("marks hub and other tRPC reads private and uncached", () => {
    expect(route).toContain('dynamic = "force-dynamic"');
    expect(route).toContain("private, no-store, max-age=0");
  });
});
