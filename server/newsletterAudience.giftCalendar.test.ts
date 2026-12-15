import { describe, expect, it } from "vitest";
import { fpuLeads, leads, subscribers, users } from "../drizzle/schema";
import {
  addGiftCalendarSubscriber,
  giftCalendarSegment,
  resolveNewsletterAudience,
} from "./newsletterAudience";

type Row = Record<string, unknown>;

/** Just enough of drizzle's builder for these helpers. `where` is not evaluated. */
function fakeDb(tables: Map<unknown, Row[]>) {
  const writes: { op: string; values: Row }[] = [];
  const query = (rows: Row[]) => {
    const p = Promise.resolve(rows) as Promise<Row[]> & Record<string, unknown>;
    p.where = () => query(rows);
    p.limit = (n: number) => query(rows.slice(0, n));
    p.innerJoin = () => query(rows);
    return p;
  };
  const db = {
    select: () => ({ from: (t: unknown) => query(tables.get(t) ?? []) }),
    insert: () => ({
      values: async (values: Row) => {
        writes.push({ op: "insert", values });
      },
    }),
    update: () => ({
      set: (values: Row) => ({
        where: async () => {
          writes.push({ op: "update", values });
        },
      }),
    }),
  };
  return { db: db as never, writes };
}

const SLUG = "12-days-of-christmas";
const TAG = giftCalendarSegment(SLUG);

describe("gift calendar signups on the newsletter list", () => {
  it("adds a new person, tagged with the campaign", async () => {
    const { db, writes } = fakeDb(new Map([[subscribers, []]]));
    const result = await addGiftCalendarSubscriber(db, { email: " Ann@Example.com ", firstName: "Ann", campaignSlug: SLUG });
    expect(result).toEqual({ created: true, tagged: true });
    expect(writes).toEqual([
      { op: "insert", values: { email: "ann@example.com", firstName: "Ann", segments: JSON.stringify([TAG]) } },
    ]);
  });

  it("keeps an unsubscribe in place when tagging someone already on the list", async () => {
    const { db, writes } = fakeDb(
      new Map([[subscribers, [{ id: 7, email: "ann@example.com", firstName: "Ann", segments: JSON.stringify(["leadgen_snack_hack", "email_opt_out"]) }]]])
    );
    await addGiftCalendarSubscriber(db, { email: "ann@example.com", campaignSlug: SLUG });
    expect(writes).toHaveLength(1);
    expect(JSON.parse(String(writes[0].values.segments))).toEqual(["leadgen_snack_hack", "email_opt_out", TAG]);
  });

  it("does nothing when the person is already tagged", async () => {
    const { db, writes } = fakeDb(
      new Map([[subscribers, [{ id: 7, email: "ann@example.com", firstName: "Ann", segments: JSON.stringify([TAG]) }]]])
    );
    expect(await addGiftCalendarSubscriber(db, { email: "ann@example.com", campaignSlug: SLUG })).toEqual({ created: false, tagged: false });
    expect(writes).toHaveLength(0);
  });

  it("sends the gift calendar audience to signups only, never to people who unsubscribed", async () => {
    const tables = new Map<unknown, Row[]>([
      [
        subscribers,
        [
          { email: "gift@example.com", firstName: "Gia", segments: JSON.stringify([TAG]) },
          { email: "gone@example.com", firstName: "Gus", segments: JSON.stringify([TAG, "email_opt_out"]) },
          { email: "snack@example.com", firstName: "Sam", segments: JSON.stringify(["leadgen_snack_hack"]) },
        ],
      ],
      [fpuLeads, []],
      [leads, [{ email: "lead@example.com", name: "Lea" }]],
      [users, [{ email: "user@example.com", name: "Uma", role: "user" }]],
    ]);
    const { db } = fakeDb(tables);
    const gift = await resolveNewsletterAudience(db, { audienceGroup: "gift_calendar" });
    expect(gift.map((r) => r.email)).toEqual(["gift@example.com"]);

    const health = await resolveNewsletterAudience(db, { audienceGroup: "health" });
    expect(health.map((r) => r.email)).toContain("gift@example.com");
    expect(health.map((r) => r.email)).not.toContain("gone@example.com");
  });
});
