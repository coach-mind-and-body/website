import { sql } from "drizzle-orm";
import type { getDb } from "./db";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

// Same SQL as drizzle/0041_workout_stream.sql. Each ADD is safe to retry.
const ADD_STREAM_UID = "ALTER TABLE `workout_videos` ADD COLUMN `streamUid` varchar(64) NULL";
const ADD_VISIBILITY =
  "ALTER TABLE `workout_videos` ADD COLUMN `visibility` ENUM('members','teaser') NOT NULL DEFAULT 'members'";
const ADD_DURATION = "ALTER TABLE `workout_videos` ADD COLUMN `durationSeconds` int NULL";
const ADD_THUMBNAIL = "ALTER TABLE `workout_videos` ADD COLUMN `thumbnailUrl` varchar(1000) NULL";
const ADD_STREAM_STATUS =
  "ALTER TABLE `workout_videos` ADD COLUMN `streamStatus` ENUM('pending','ready','error') NULL";

function isAlreadyApplied(err: unknown): boolean {
  const row = err as { code?: string; message?: string; cause?: { code?: string; message?: string } };
  const text = `${row?.code ?? ""} ${row?.message ?? ""} ${row?.cause?.code ?? ""} ${row?.cause?.message ?? ""} ${String(err)}`;
  return text.includes("ER_DUP_FIELDNAME") || text.includes("Duplicate column") || text.includes("1060");
}

async function runIgnoring(db: Db, statement: string): Promise<void> {
  try {
    await db.execute(sql.raw(statement));
  } catch (err) {
    if (isAlreadyApplied(err)) return;
    throw err;
  }
}

let ready: Promise<void> | null = null;

/** Idempotent Stream columns on workout_videos. Safe on every boot. */
export async function ensureWorkoutVideoSchema(db: Db): Promise<void> {
  if (!ready) {
    ready = (async () => {
      await runIgnoring(db, ADD_STREAM_UID);
      await runIgnoring(db, ADD_VISIBILITY);
      await runIgnoring(db, ADD_DURATION);
      await runIgnoring(db, ADD_THUMBNAIL);
      await runIgnoring(db, ADD_STREAM_STATUS);
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  await ready;
}
