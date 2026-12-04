import { beforeEach, describe, expect, it, vi } from "vitest";
import { getTableName, type SQL } from "drizzle-orm";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import type { User } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { viewProgramForClient } from "./programAccess";
import { moduleUnlocksForClient } from "./programRoster";

vi.mock("./db", () => ({
  getDb: vi.fn(),
}));

vi.mock("./notifications", () => ({
  sendPostSessionEmail: vi.fn(async () => true),
  sendPostSessionSMS: vi.fn(async () => true),
  sendBalanceReminderEmail: vi.fn(async () => true),
  sendModuleUnlockedEmail: vi.fn(async () => true),
  sendWelcomeAndSetPasswordEmail: vi.fn(async () => true),
}));

import { getDb } from "./db";
import { enrollmentRouter } from "./routers/enrollment";
import { reclaimHubRouter } from "./routers/reclaimHub";

type Row = Record<string, unknown>;

const dialect = new MySqlDialect();

function rowMatches(row: Row, condition: unknown) {
  const query = dialect.sqlToQuery(condition as SQL);
  const clauses: { column: string; op: "eq" | "in"; count: number }[] = [];
  const pattern = /`[^`]+`\.`([^`]+)`\s*(=|in)\s*(\((?:\?,\s*)*\?\)|\?)/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(query.sql))) {
    clauses.push({
      column: match[1],
      op: match[2].toLowerCase() === "in" ? "in" : "eq",
      count: match[3].split("?").length - 1,
    });
  }
  if (clauses.length === 0) return false;
  let index = 0;
  for (const clause of clauses) {
    const params = query.params.slice(index, index + clause.count);
    index += clause.count;
    const value = row[clause.column];
    if (clause.op === "eq") {
      if (value !== params[0]) return false;
    } else if (!params.some((param) => param === value)) {
      return false;
    }
  }
  return true;
}

function memoryDb(seed: {
  modules?: Row[];
  progress?: Row[];
  enrollments?: Row[];
  sessions?: Row[];
  users?: Row[];
}) {
  const modules = (seed.modules ?? []).map((row) => ({ ...row }));
  const progress = (seed.progress ?? []).map((row) => ({ ...row }));
  const enrollments = (seed.enrollments ?? []).map((row) => ({ ...row }));
  const sessions = (seed.sessions ?? []).map((row) => ({ ...row }));
  const users = (seed.users ?? []).map((row) => ({ ...row }));
  let transactions = 0;
  let moduleLookups = 0;

  function rowsFor(table: unknown) {
    const name = getTableName(table as never);
    if (name === "program_modules") return modules;
    if (name === "module_progress") return progress;
    if (name === "enrollments") return enrollments;
    if (name === "coaching_sessions") return sessions;
    if (name === "users") return users;
    throw new Error(`Unexpected table ${name}`);
  }

  function chain(rows: Row[]) {
    let current = rows;
    const builder = {
      orderBy() {
        current = [...current].sort((a, b) => Number(a.id) - Number(b.id));
        return builder;
      },
      limit(n: number) {
        return Promise.resolve(current.slice(0, n));
      },
      then(onFulfilled?: (value: Row[]) => unknown, onRejected?: (reason: unknown) => unknown) {
        return Promise.resolve(current).then(onFulfilled, onRejected);
      },
    };
    return builder;
  }

  const db: {
    select(): {
      from(table: unknown): {
        where(condition: unknown): ReturnType<typeof chain>;
      };
    };
    update(table: unknown): {
      set(values: Row): { where(condition: unknown): Promise<void> };
    };
    insert(table: unknown): { values(value: Row | Row[]): Promise<void> };
    transaction(fn: (tx: unknown) => Promise<unknown>): Promise<unknown>;
  } = {
    select() {
      return {
        from(table: unknown) {
          if (getTableName(table as never) === "program_modules") moduleLookups += 1;
          return {
            where(condition: unknown) {
              return chain(rowsFor(table).filter((row) => rowMatches(row, condition)));
            },
          };
        },
      };
    },
    update(table: unknown) {
      return {
        set(values: Row) {
          return {
            where(condition: unknown) {
              for (const row of rowsFor(table)) {
                if (rowMatches(row, condition)) Object.assign(row, values);
              }
              return Promise.resolve();
            },
          };
        },
      };
    },
    insert(table: unknown) {
      return {
        values(value: Row | Row[]) {
          const target = rowsFor(table);
          const list = Array.isArray(value) ? value : [value];
          for (const row of list) {
            const id = target.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;
            target.push({ id, completedAt: null, ...row });
          }
          return Promise.resolve();
        },
      };
    },
    transaction(fn) {
      transactions += 1;
      return fn(db);
    },
  };

  return {
    db,
    modules,
    progress,
    enrollments,
    sessions,
    users,
    get transactions() {
      return transactions;
    },
    get moduleLookups() {
      return moduleLookups;
    },
  };
}

function context(role: "admin" | "user" | null): TrpcContext {
  const user =
    role === null
      ? null
      : ({
          id: 1,
          openId: "test",
          email: role === "admin" ? "coach@mindandbodyresetcoach.com" : "client@example.com",
          name: role === "admin" ? "Lee Anne" : "Client",
          role,
        } as User);
  return { user, req: new Request("https://mindandbodyresetcoach.com/admin") };
}

const emptyAccess = {
  assignments: [],
  submissions: [],
  clientFiles: [],
  libraryFiles: [],
};

describe("adminPublishModule", () => {
  beforeEach(() => {
    vi.mocked(getDb).mockReset();
  });

  it("rejects someone who is not an admin", async () => {
    const client = reclaimHubRouter.createCaller(context("user"));
    await expect(
      client.adminPublishModule({ moduleId: 7, userIds: [1], publish: true }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const guest = reclaimHubRouter.createCaller(context(null));
    await expect(
      guest.adminPublishModule({ moduleId: 7, userIds: [1], publish: true }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("unlocks only the checked enrolled people, and a second publish does not duplicate or reset progress", async () => {
    const unlockedAt = new Date("2026-03-01T00:00:00.000Z");
    const completedAt = new Date("2026-03-02T00:00:00.000Z");
    const revivedCompleted = new Date("2026-04-01T00:00:00.000Z");
    const mem = memoryDb({
      modules: [{ id: 7, program: "reclaim", order: 1, title: "Week 1", isPublished: false }],
      progress: [
        { id: 10, userId: 2, moduleId: 7, unlockedAt, completedAt },
        { id: 11, userId: 4, moduleId: 7, unlockedAt: null, completedAt: revivedCompleted },
      ],
      enrollments: [
        { id: 1, userId: 1, program: "reclaim", status: "active" },
        { id: 2, userId: 2, program: "reclaim", status: "active" },
        { id: 3, userId: 3, program: "reclaim", status: "active" },
        { id: 4, userId: 4, program: "reclaim", status: "active" },
        { id: 5, userId: 99, program: "fpu", status: "active" },
      ],
    });
    vi.mocked(getDb).mockResolvedValue(mem.db as never);
    const admin = reclaimHubRouter.createCaller(context("admin"));

    const first = await admin.adminPublishModule({
      moduleId: 7,
      userIds: [1, 2, 4, 99, 1],
      publish: true,
    });

    expect(first.isPublished).toBe(true);
    expect(mem.modules[0].isPublished).toBe(true);
    expect(first.insertedUserIds).toEqual([1]);
    expect(first.unchangedUserIds).toEqual([2]);
    expect(first.revivedUserIds).toEqual([4]);
    expect(mem.transactions).toBe(1);
    expect(mem.progress.map((row) => row.userId).sort()).toEqual([1, 2, 4]);

    const kept = mem.progress.find((row) => row.userId === 2);
    const revived = mem.progress.find((row) => row.userId === 4);
    const inserted = mem.progress.find((row) => row.userId === 1);
    expect(kept?.unlockedAt).toBe(unlockedAt);
    expect(kept?.completedAt).toBe(completedAt);
    expect(revived?.completedAt).toBe(revivedCompleted);
    expect(revived?.unlockedAt).toBeInstanceOf(Date);
    expect(inserted?.unlockedAt).toBeInstanceOf(Date);

    const insertedUnlock = inserted?.unlockedAt;
    const revivedUnlock = revived?.unlockedAt;
    const again = await admin.adminPublishModule({
      moduleId: 7,
      userIds: [1, 2, 4, 99],
      publish: true,
    });

    expect(again.insertedUserIds).toEqual([]);
    expect(again.revivedUserIds).toEqual([]);
    expect(again.unchangedUserIds).toEqual([1, 2, 4]);
    expect(mem.progress).toHaveLength(3);
    expect(mem.progress.find((row) => row.userId === 1)?.unlockedAt).toBe(insertedUnlock);
    expect(mem.progress.find((row) => row.userId === 2)?.unlockedAt).toBe(unlockedAt);
    expect(mem.progress.find((row) => row.userId === 2)?.completedAt).toBe(completedAt);
    expect(mem.progress.find((row) => row.userId === 4)?.unlockedAt).toBe(revivedUnlock);
    expect(mem.progress.find((row) => row.userId === 4)?.completedAt).toBe(revivedCompleted);

    const visible = (progress: { moduleId: number; unlockedAt: Date | null }[]) =>
      viewProgramForClient({
        program: "reclaim",
        isAdmin: false,
        enrollments: [{ id: 1, program: "reclaim", status: "active" }],
        modules: [{ id: 7, program: "reclaim", isPublished: true, order: 1 }],
        progress,
        ...emptyAccess,
      }).moduleIds;
    expect(visible([{ moduleId: 7, unlockedAt: insertedUnlock as Date }])).toEqual([7]);
    expect(visible([])).toEqual([]);
  });

  it("publishes without unlocking anyone when no one is checked", async () => {
    const mem = memoryDb({
      modules: [{ id: 8, program: "reclaim", order: 2, title: "Week 2", isPublished: false }],
      enrollments: [{ id: 1, userId: 1, program: "reclaim", status: "active" }],
    });
    vi.mocked(getDb).mockResolvedValue(mem.db as never);
    const admin = reclaimHubRouter.createCaller(context("admin"));

    const result = await admin.adminPublishModule({ moduleId: 8, userIds: [], publish: true });

    expect(result.isPublished).toBe(true);
    expect(result.insertedUserIds).toEqual([]);
    expect(mem.progress).toEqual([]);
    expect(mem.modules[0].isPublished).toBe(true);
    expect(
      viewProgramForClient({
        program: "reclaim",
        isAdmin: false,
        enrollments: [{ id: 1, program: "reclaim", status: "active" }],
        modules: [{ id: 8, program: "reclaim", isPublished: true, order: 2 }],
        progress: [],
        ...emptyAccess,
      }).moduleIds,
    ).toEqual([]);
  });

  it("keeps an unpublished module hidden even after it is unlocked", async () => {
    const mem = memoryDb({
      modules: [{ id: 9, program: "reclaim", order: 3, title: "Draft week", isPublished: false }],
      enrollments: [{ id: 1, userId: 1, program: "reclaim", status: "active" }],
    });
    vi.mocked(getDb).mockResolvedValue(mem.db as never);
    const admin = reclaimHubRouter.createCaller(context("admin"));

    const result = await admin.adminPublishModule({ moduleId: 9, userIds: [1], publish: false });

    expect(result.isPublished).toBe(false);
    expect(mem.modules[0].isPublished).toBe(false);
    expect(mem.progress).toHaveLength(1);
    expect(
      viewProgramForClient({
        program: "reclaim",
        isAdmin: false,
        enrollments: [{ id: 1, program: "reclaim", status: "active" }],
        modules: [{ id: 9, program: "reclaim", isPublished: false, order: 3 }],
        progress: [{ moduleId: 9, unlockedAt: mem.progress[0].unlockedAt as Date }],
        ...emptyAccess,
      }).moduleIds,
    ).toEqual([]);
  });
});

describe("session completion unlocks by program and week", () => {
  beforeEach(() => {
    vi.mocked(getDb).mockReset();
  });

  it("unlocks the module for that program's week, not the same week in another program", async () => {
    const mem = memoryDb({
      modules: [
        { id: 1, program: "reclaim", order: 2, title: "Reclaim week 2", isPublished: true },
        { id: 2, program: "fpu", order: 2, title: "FPU week 2", isPublished: true },
      ],
      enrollments: [{ id: 50, userId: 9, program: "fpu", status: "active" }],
      sessions: [{ id: 3, enrollmentId: 50, userId: 9, sessionNumber: 2, status: "scheduled", adminNotes: null }],
      users: [{ id: 9, name: "Ada", email: "ada@example.com" }],
    });
    vi.mocked(getDb).mockResolvedValue(mem.db as never);
    const admin = enrollmentRouter.createCaller(context("admin"));

    await admin.completeSession({ sessionId: 3 });
    await vi.waitFor(() => {
      expect(mem.progress.map((row) => row.moduleId)).toEqual([2]);
    });
    expect(mem.progress[0].userId).toBe(9);

    const unlockedAt = mem.progress[0].unlockedAt;
    await admin.completeSession({ sessionId: 3 });
    await vi.waitFor(() => {
      expect(mem.transactions).toBeGreaterThanOrEqual(2);
    });
    expect(mem.progress).toHaveLength(1);
    expect(mem.progress[0].moduleId).toBe(2);
    expect(mem.progress[0].unlockedAt).toBe(unlockedAt);
  });

  it("does not unlock a same-week module from another program when this program's module is still a draft", async () => {
    const mem = memoryDb({
      modules: [
        { id: 1, program: "reclaim", order: 1, title: "Reclaim week 1", isPublished: true },
        { id: 4, program: "fpu", order: 1, title: "FPU draft", isPublished: false },
      ],
      enrollments: [{ id: 50, userId: 9, program: "fpu", status: "active" }],
      sessions: [{ id: 4, enrollmentId: 50, userId: 9, sessionNumber: 1, status: "scheduled", adminNotes: null }],
      users: [{ id: 9, name: "Ada", email: "ada@example.com" }],
    });
    vi.mocked(getDb).mockResolvedValue(mem.db as never);
    const admin = enrollmentRouter.createCaller(context("admin"));

    await admin.completeSession({ sessionId: 4 });
    await vi.waitFor(() => {
      expect(mem.moduleLookups).toBeGreaterThan(0);
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(mem.progress).toEqual([]);
  });
});

describe("roster module unlocks", () => {
  it("marks a module unlocked only when that client has unlockedAt", () => {
    const status = moduleUnlocksForClient(
      [
        { id: 1, order: 2, title: "Later" },
        { id: 2, order: 1, title: "First" },
      ],
      [
        { userId: 5, moduleId: 2, unlockedAt: new Date("2026-05-01") },
        { userId: 5, moduleId: 1, unlockedAt: null },
        { userId: 9, moduleId: 1, unlockedAt: new Date("2026-05-02") },
      ],
      5,
    );
    expect(status).toEqual([
      { id: 2, order: 1, title: "First", unlocked: true },
      { id: 1, order: 2, title: "Later", unlocked: false },
    ]);
  });
});
