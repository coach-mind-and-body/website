import { beforeEach, describe, expect, it, vi } from "vitest";
import { getTableName, type SQL } from "drizzle-orm";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import {
  bellyResetEmailSends,
  bellyResetRampSignups,
  bellyResetSignups,
} from "./bellyResetTables";

vi.mock("./db", () => ({
  getDb: vi.fn(),
}));

vi.mock("./ensureBellyResetSchema", () => ({
  ensureBellyResetSchema: vi.fn(async () => undefined),
}));

vi.mock("./emailMarketing", async () => {
  const actual = await vi.importActual<typeof import("./emailMarketing")>("./emailMarketing");
  return {
    ...actual,
    sendMarketingEmail: vi.fn(async () => ({ ok: true })),
  };
});

import { getDb } from "./db";
import { sendMarketingEmail } from "./emailMarketing";
import { confirmBellyResetCheckout, enrollPaidBellyReset, lookupPaidBellyResetClaim } from "./bellyReset";

type Row = Record<string, unknown>;

const dialect = new MySqlDialect();

function predicates(condition: unknown): { equals: { column: string; value: unknown }[]; notNull: string[] } {
  const query = dialect.sqlToQuery(condition as SQL);
  const equals: { column: string; value: unknown }[] = [];
  const notNull: string[] = [];
  const parts = query.sql.split(/\band\b/i);
  let paramIndex = 0;
  for (const part of parts) {
    const columns = [...part.matchAll(/`([^`]+)`/g)].map((match) => match[1]);
    const placeholders = part.match(/\?/g)?.length ?? 0;
    if (/is not null/i.test(part) && columns.length > 0) {
      notNull.push(columns[columns.length - 1]!);
    } else if (columns.length > 0 && placeholders === 1) {
      equals.push({ column: columns[columns.length - 1]!, value: query.params[paramIndex] });
    }
    paramIndex += placeholders;
  }
  return { equals, notNull };
}

function memoryDb(seed?: { signups?: Row[] }) {
  const tables = new Map<string, Row[]>();

  function store(table: unknown): Row[] {
    const name = getTableName(table as never);
    let rows = tables.get(name);
    if (!rows) {
      rows = [];
      tables.set(name, rows);
    }
    return rows;
  }

  if (seed?.signups) store(bellyResetSignups).push(...seed.signups);

  function matching(table: unknown, condition: unknown): Row[] {
    const preds = predicates(condition);
    return store(table).filter(
      (row) =>
        preds.equals.every((pred) => row[pred.column] === pred.value) &&
        preds.notNull.every((column) => row[column] != null)
    );
  }

  const db = {
    select() {
      return {
        from(table: unknown) {
          return {
            where(condition: unknown) {
              const rows = matching(table, condition);
              return Object.assign(Promise.resolve(rows), {
                limit: async (n: number) => rows.slice(0, n),
              });
            },
          };
        },
      };
    },
    update(table: unknown) {
      return {
        set(values: Row) {
          return {
            async where(condition: unknown) {
              for (const row of matching(table, condition)) Object.assign(row, values);
            },
          };
        },
      };
    },
    insert(table: unknown) {
      return {
        values(row: Row) {
          const rows = store(table);
          const id = rows.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;
          const created = { id, ...row };
          rows.push(created);
          const result = Promise.resolve([{ insertId: id }]);
          return Object.assign(result, {
            $returningId: async () => [{ id }],
          });
        },
      };
    },
    async execute() {
      return [];
    },
  };

  return { db, store };
}

const paidSession = {
  id: "cs_paid_mia",
  payment_status: "paid",
  status: "complete",
  customer_details: { email: "mia@example.com", name: "Mia Chen" },
  custom_fields: [{ key: "firstname", text: { value: "Mia" } }],
  metadata: {
    product: "belly_reset",
    belly_type: "belly-gut",
    referral_code: "refmia",
    utm_source: "meta",
  },
};

describe("paid Belly Reset enrollment", () => {
  beforeEach(() => {
    vi.mocked(getDb).mockReset();
    vi.mocked(sendMarketingEmail).mockClear();
  });

  it("refuses enrollment until payment is confirmed", async () => {
    await expect(
      enrollPaidBellyReset({
        sessionId: "cs_unpaid",
        email: "mia@example.com",
        paymentConfirmed: false,
      })
    ).rejects.toThrow("Payment is not confirmed");
    await expect(
      confirmBellyResetCheckout({
        ...paidSession,
        payment_status: "unpaid",
      })
    ).rejects.toThrow("Payment is not confirmed");
  });

  it("creates one enrollment from a confirmed webhook and stays idempotent", async () => {
    const mem = memoryDb({
      signups: [
        {
          id: 1,
          email: "host@example.com",
          firstName: "Host",
          referralCode: "refmia",
          paidAt: new Date(),
          claimToken: "host-claim",
          kickstartToken: "host-kick",
        },
      ],
    });
    vi.mocked(getDb).mockResolvedValue(mem.db as never);

    const first = await confirmBellyResetCheckout(paidSession);
    const second = await confirmBellyResetCheckout(paidSession);

    const signups = mem.store(bellyResetSignups).filter((row) => row.email === "mia@example.com");
    expect(signups).toHaveLength(1);
    expect(signups[0]).toMatchObject({
      email: "mia@example.com",
      firstName: "Mia",
      bellyType: "belly-gut",
      referredByCode: "refmia",
      stripeSessionId: "cs_paid_mia",
    });
    expect(signups[0]?.paidAt).toBeTruthy();
    expect(signups[0]?.kickstartToken).toBeTruthy();
    expect(signups[0]?.referralCode).toBeTruthy();
    expect(first.claimToken).toBe(second.claimToken);
    expect(JSON.parse(String(signups[0]?.tagsJson))).toEqual(
      expect.arrayContaining(["leadgen_belly_reset", "belly_reset_paid", "belly-gut"])
    );

    const ramp = mem.store(bellyResetRampSignups).filter((row) => row.email === "mia@example.com");
    expect(ramp).toHaveLength(1);
    expect(ramp[0]?.source).toBe("challenge");
    expect(ramp[0]?.rampStartedAt).toBeTruthy();

    expect(sendMarketingEmail).toHaveBeenCalledTimes(1);
    expect(mem.store(bellyResetEmailSends)).toHaveLength(1);

    const lookup = await lookupPaidBellyResetClaim(paidSession);
    expect(lookup.ready).toBe(true);
    if (lookup.ready) {
      expect(lookup.email).toBe("mia@example.com");
      expect(lookup.firstName).toBe("Mia");
    }
  });


  it("does not create an enrollment from an unpaid session lookup", async () => {
    const mem = memoryDb();
    vi.mocked(getDb).mockResolvedValue(mem.db as never);
    await expect(
      lookupPaidBellyResetClaim({
        ...paidSession,
        payment_status: "unpaid",
      })
    ).rejects.toThrow("Payment is not confirmed");
    expect(mem.store(bellyResetSignups)).toHaveLength(0);
  });
});
