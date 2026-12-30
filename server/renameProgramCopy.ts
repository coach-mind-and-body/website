import { sql } from "drizzle-orm";
import type { getDb } from "./db";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

/**
 * Visitor-facing program name cleanup for seeded blog and show-note rows.
 * SEO fields (seoTitle, seoDescription, schema*) stay untouched.
 * Idempotent: REPLACE is a no-op once the old name is gone.
 */
const PROGRAM_NAME_REPLACEMENTS: Array<[string, string]> = [
  ["R.E.C.L.A.I.M.", "6 Habits in 6 Weeks"],
  ["Join the Reclaim Program", "Join 6 Habits in 6 Weeks"],
  ["Reclaim Hub", "program hub"],
];

async function replaceColumn(db: Db, table: string, column: string, from: string, to: string) {
  await db.execute(
    sql.raw(
      `UPDATE \`${table}\` SET \`${column}\` = REPLACE(\`${column}\`, ${sqlString(from)}, ${sqlString(to)}) WHERE \`${column}\` LIKE ${sqlString(`%${from}%`)}`
    )
  );
}

function sqlString(value: string): string {
  return `'${value.replace(/\\/g, "\\\\").replace(/'/g, "''")}'`;
}

export async function renameProgramCopy(db: Db): Promise<void> {
  for (const [from, to] of PROGRAM_NAME_REPLACEMENTS) {
    await replaceColumn(db, "blog_posts", "title", from, to);
    await replaceColumn(db, "blog_posts", "excerpt", from, to);
    await replaceColumn(db, "blog_posts", "content", from, to);
    await replaceColumn(db, "blog_posts", "coverImageAlt", from, to);
    await replaceColumn(db, "podcast_episodes", "title", from, to);
    await replaceColumn(db, "podcast_episodes", "showNotesHtml", from, to);
    await replaceColumn(db, "podcast_episodes", "youtubeDescription", from, to);
  }
}
