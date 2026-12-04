import { and, asc, eq, inArray } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import type { ProgramId } from "@shared/programs";
import { enrollments, moduleProgress, programModules } from "../drizzle/schema";
import type { getDb } from "./db";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

/** Drizzle's transaction handle has the same read/write methods we use here. */
type UnlockExecutor = {
  select: Db["select"];
  insert: Db["insert"];
  update: Db["update"];
};

export type ModuleUnlockWrite = {
  insertedUserIds: number[];
  /** Rows that already had unlockedAt. unlockedAt and completedAt are left alone. */
  unchangedUserIds: number[];
  /** Rows that existed without unlockedAt. completedAt is left alone. */
  revivedUserIds: number[];
};

const emptyWrite = (): ModuleUnlockWrite => ({
  insertedUserIds: [],
  unchangedUserIds: [],
  revivedUserIds: [],
});

/**
 * Create a module_progress row when this person does not have one.
 * An existing row keeps its unlockedAt and completedAt.
 * A row with no unlockedAt is unlocked without touching completedAt.
 */
export async function applyModuleUnlock(
  db: UnlockExecutor,
  moduleId: number,
  userIds: number[],
): Promise<ModuleUnlockWrite> {
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return emptyWrite();

  const existing = await db
    .select()
    .from(moduleProgress)
    .where(and(eq(moduleProgress.moduleId, moduleId), inArray(moduleProgress.userId, ids)));

  const byUser = new Map<number, (typeof existing)[number]>();
  for (const row of existing) {
    if (!byUser.has(row.userId)) byUser.set(row.userId, row);
  }

  const insertedUserIds: number[] = [];
  const unchangedUserIds: number[] = [];
  const revivedUserIds: number[] = [];
  const now = new Date();

  for (const userId of ids) {
    const row = byUser.get(userId);
    if (!row) {
      insertedUserIds.push(userId);
      continue;
    }
    if (row.unlockedAt == null) {
      await db.update(moduleProgress).set({ unlockedAt: now }).where(eq(moduleProgress.id, row.id));
      revivedUserIds.push(userId);
      continue;
    }
    unchangedUserIds.push(userId);
  }

  if (insertedUserIds.length > 0) {
    await db.insert(moduleProgress).values(
      insertedUserIds.map((userId) => ({
        userId,
        moduleId,
        unlockedAt: now,
      })),
    );
  }

  return { insertedUserIds, unchangedUserIds, revivedUserIds };
}

export async function ensureModuleUnlocked(db: Db, moduleId: number, userIds: number[]) {
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return emptyWrite();
  return db.transaction(async (tx) => applyModuleUnlock(tx as unknown as UnlockExecutor, moduleId, ids));
}

export type PublishModuleResult = ModuleUnlockWrite & {
  moduleId: number;
  isPublished: boolean;
};

/**
 * Publish a module and unlock it for the given people in one transaction.
 * Only active enrollments in that module's program are unlocked.
 * Passing no user ids publishes without unlocking anyone.
 * publish: false leaves isPublished as it is and only unlocks.
 */
export async function publishAndUnlockModule(
  db: Db,
  input: { moduleId: number; userIds: number[]; publish: boolean },
): Promise<PublishModuleResult> {
  return db.transaction(async (tx) => {
    const executor = tx as unknown as UnlockExecutor;
    const [mod] = await executor
      .select()
      .from(programModules)
      .where(eq(programModules.id, input.moduleId))
      .limit(1);
    if (!mod) {
      throw new TRPCError({ code: "NOT_FOUND", message: "Module not found." });
    }

    if (input.publish) {
      await executor
        .update(programModules)
        .set({ isPublished: true })
        .where(eq(programModules.id, mod.id));
    }

    const requested = [...new Set(input.userIds)];
    let allowed = requested;
    if (requested.length > 0) {
      const enrolled = await executor
        .select({ userId: enrollments.userId })
        .from(enrollments)
        .where(
          and(
            eq(enrollments.program, mod.program),
            eq(enrollments.status, "active"),
            inArray(enrollments.userId, requested),
          ),
        );
      const enrolledIds = new Set(enrolled.map((row) => row.userId));
      allowed = requested.filter((id) => enrolledIds.has(id));
    }

    const write = await applyModuleUnlock(executor, mod.id, allowed);
    return {
      moduleId: mod.id,
      isPublished: input.publish ? true : mod.isPublished,
      ...write,
    };
  });
}

export type SessionModuleUnlock = {
  moduleId: number;
  title: string;
  order: number;
  newlyUnlocked: boolean;
};

/**
 * Completing a session unlocks that week in the same program.
 * Week numbers are reused by every program, so order alone is not enough.
 */
export async function unlockPublishedModuleForCompletedSession(
  db: Db,
  input: { program: ProgramId; week: number; userId: number },
): Promise<SessionModuleUnlock | null> {
  const [mod] = await db
    .select()
    .from(programModules)
    .where(and(eq(programModules.program, input.program), eq(programModules.order, input.week)))
    .orderBy(asc(programModules.id))
    .limit(1);

  if (!mod?.isPublished) return null;

  const write = await ensureModuleUnlocked(db, mod.id, [input.userId]);
  return {
    moduleId: mod.id,
    title: mod.title,
    order: mod.order,
    newlyUnlocked: write.insertedUserIds.includes(input.userId) || write.revivedUserIds.includes(input.userId),
  };
}
