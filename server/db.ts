import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;
let schemaReady: Promise<void> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  if (_db && !schemaReady) {
    const db = _db;
    schemaReady = import("./ensureProgramSchema")
      .then((mod) => mod.ensureProgramEnrollmentSchema(db))
      .then(() => import("./ensureFormSchema"))
      .then((mod) => mod.ensureFormSchema(db))
      .then(() => import("./ensureApnsSchema"))
      .then((mod) => mod.ensureApnsSchema(db))
      .then(() => import("./ensureFastingSchema"))
      .then((mod) => mod.ensureFastingSchema(db))
      .then(() => import("./ensureCampaignSchema"))
      .then((mod) => mod.ensureCampaignSchema(db))
      .then(() => import("./ensureCampaignPushSchema"))
      .then((mod) => mod.ensureCampaignPushSchema(db))
      .then(() => import("./ensureNewsletterAudienceSchema"))
      .then((mod) => mod.ensureNewsletterAudienceSchema(db))
      .then(() => import("./ensureWorkoutVideoSchema"))
      .then((mod) => mod.ensureWorkoutVideoSchema(db))
      .then(() => import("./ensureAlumniContinuitySchema"))
      .then((mod) => mod.ensureAlumniContinuitySchema(db))
      .then(() => import("./ensureBellyResetSchema"))
      .then((mod) => mod.ensureBellyResetSchema(db))
      .then(() => import("./ensureChallengeHubSchema"))
      .then((mod) => mod.ensureChallengeHubSchema(db))
      .then(() => import("./renameProgramCopy"))
      .then((mod) => mod.renameProgramCopy(db))
      .catch((error) => {
        schemaReady = null;
        console.error("[Database] Schema ensure failed:", error);
      });
  }
  if (schemaReady) await schemaReady;
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    const { isAdminEmail } = await import("../shared/adminEmails");
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId || isAdminEmail(user.email)) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// TODO: add feature queries here as your schema grows.
