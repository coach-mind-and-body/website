import { beforeEach, describe, expect, it, vi } from "vitest";
import { getTableName } from "drizzle-orm";
import { evaluateKickstartEligibility } from "@shared/kickstartEligibility";

vi.mock("./db", () => ({
  getDb: vi.fn(),
}));

vi.mock("./ensureBellyResetSchema", () => ({
  ensureBellyResetSchema: vi.fn(async () => undefined),
}));

vi.mock("./bellyReset", () => ({
  isKickstartOfferEnded: vi.fn(async () => false),
  resolveKickstartOffer: vi.fn(async () => ({ ok: false, reason: "missing" })),
}));

import { getDb } from "./db";
import { isKickstartOfferEnded, resolveKickstartOffer } from "./bellyReset";
import { isKickstartEligible } from "./kickstartEligibility";

type Row = Record<string, unknown>;

function memoryDb(tables: Record<string, Row[]>) {
  return {
    select() {
      return {
        from(table: unknown) {
          const name = getTableName(table as never);
          const rowsFor = () => tables[name] ?? [];
          const chain = {
            innerJoin() {
              return chain;
            },
            where() {
              const rows = rowsFor();
              return Object.assign(Promise.resolve(rows), {
                limit: async (n: number) => rows.slice(0, n),
              });
            },
            limit: async (n: number) => rowsFor().slice(0, n),
          };
          return chain;
        },
      };
    },
  };
}

const none = {
  offerEnded: false,
  tokenOk: false,
  twelveDays: false,
  bellyResetPaid: false,
  warmup: false,
  otherSeasonalCampaign: false,
  appChallenge: false,
  challengeGroup: false,
  christmasKickstartRow: false,
};

describe("evaluateKickstartEligibility", () => {
  it("gives the Kickstart price to a 12 Days participant", () => {
    expect(evaluateKickstartEligibility({ ...none, twelveDays: true })).toBe(true);
  });

  it("gives the Kickstart price to a paid Belly Reset buyer", () => {
    expect(evaluateKickstartEligibility({ ...none, bellyResetPaid: true })).toBe(true);
  });

  it("gives the Kickstart price to a free warm-up joiner", () => {
    expect(evaluateKickstartEligibility({ ...none, warmup: true })).toBe(true);
  });

  it("keeps list price for a non-participant", () => {
    expect(evaluateKickstartEligibility(none)).toBe(false);
  });

  it("ends the challenge price after the deadline even for participants and token links", () => {
    expect(evaluateKickstartEligibility({ ...none, twelveDays: true, tokenOk: true, offerEnded: true })).toBe(false);
  });

  it("keeps a valid token link eligible before the deadline", () => {
    expect(evaluateKickstartEligibility({ ...none, tokenOk: true })).toBe(true);
  });
});

describe("isKickstartEligible", () => {
  beforeEach(() => {
    vi.mocked(isKickstartOfferEnded).mockResolvedValue(false);
    vi.mocked(resolveKickstartOffer).mockResolvedValue({ ok: false, reason: "missing" } as never);
    vi.mocked(getDb).mockReset();
  });

  it("detects a 12 Days of Christmas signup", async () => {
    vi.mocked(getDb).mockResolvedValue(
      memoryDb({
        seasonal_campaign_signups: [{ slug: "12-days-of-christmas", email: "owner@example.com", userId: 7 }],
      }) as never
    );
    await expect(isKickstartEligible({ id: 7, email: "owner@example.com" })).resolves.toMatchObject({
      eligible: true,
      source: "twelve-days",
    });
  });

  it("detects a paid 5-Day Belly Reset buyer", async () => {
    vi.mocked(getDb).mockResolvedValue(
      memoryDb({
        belly_reset_signups: [{ email: "mia@example.com", paidAt: new Date() }],
      }) as never
    );
    await expect(isKickstartEligible({ email: "mia@example.com" })).resolves.toMatchObject({
      eligible: true,
      source: "belly-reset",
    });
  });

  it("detects a free warm-up signup", async () => {
    vi.mocked(getDb).mockResolvedValue(
      memoryDb({
        belly_reset_ramp_signups: [{ id: 3, email: "warmup@example.com" }],
      }) as never
    );
    await expect(isKickstartEligible({ email: "warmup@example.com" })).resolves.toMatchObject({
      eligible: true,
      source: "warmup",
    });
  });

  it("keeps list price for a signed-in non-participant", async () => {
    vi.mocked(getDb).mockResolvedValue(memoryDb({}) as never);
    await expect(isKickstartEligible({ id: 9, email: "guest@example.com" })).resolves.toMatchObject({
      eligible: false,
    });
  });

  it("returns list price after the deadline", async () => {
    vi.mocked(isKickstartOfferEnded).mockResolvedValue(true);
    vi.mocked(getDb).mockResolvedValue(
      memoryDb({
        seasonal_campaign_signups: [{ slug: "12-days-of-christmas", email: "owner@example.com", userId: 7 }],
      }) as never
    );
    await expect(isKickstartEligible({ id: 7, email: "owner@example.com" })).resolves.toMatchObject({
      eligible: false,
      offerEnded: true,
    });
  });

  it("keeps a valid kickstart token link working", async () => {
    vi.mocked(resolveKickstartOffer).mockResolvedValue({
      ok: true,
      email: "mia@example.com",
      token: "tok_mia_unique",
      source: "challenge",
    } as never);
    vi.mocked(getDb).mockResolvedValue(memoryDb({}) as never);
    await expect(
      isKickstartEligible({ email: "mia@example.com" }, { token: "tok_mia_unique" })
    ).resolves.toMatchObject({
      eligible: true,
      tokenOk: true,
      source: "token",
    });
  });
});
