import { desc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { bellyQuizLeads, sequenceEnrollments, subscribers } from "../drizzle/schema";
import {
  BELLY_QUIZ_SEGMENT,
  BELLY_QUIZ_SEQUENCE_ID,
  isBellyTypeTag,
  scoreBellyQuiz,
  type BellyQuizScoreResult,
  type BellyTypeTag,
} from "@shared/bellyQuiz";
import { getDb } from "./db";
import { ensureBellyQuizSchema } from "./ensureBellyQuizSchema";

export type StoredBellyQuizLead = {
  id: number;
  email: string;
  firstName: string | null;
  bellyType: BellyTypeTag;
  answersJson: string;
  scoresJson: string;
  resultToken: string;
  subscriberId: number | null;
  createdAt: Date;
  updatedAt: Date;
};

export type BellyQuizLeadStore = {
  findByEmail(email: string): Promise<StoredBellyQuizLead | null>;
  findByToken(token: string): Promise<StoredBellyQuizLead | null>;
  insert(lead: Omit<StoredBellyQuizLead, "id" | "createdAt" | "updatedAt">): Promise<StoredBellyQuizLead>;
  update(
    id: number,
    patch: Partial<Pick<StoredBellyQuizLead, "firstName" | "bellyType" | "answersJson" | "scoresJson" | "subscriberId">>
  ): Promise<StoredBellyQuizLead>;
  list(): Promise<StoredBellyQuizLead[]>;
};

export type SaveBellyQuizLeadInput = {
  email: string;
  firstName: string;
  answers: string[];
};

export type SaveBellyQuizLeadResult = {
  lead: StoredBellyQuizLead;
  scored: BellyQuizScoreResult;
  created: boolean;
};

function normalizeEmail(email: string): string {
  return email.toLowerCase().trim();
}

function asTag(value: string): BellyTypeTag {
  return isBellyTypeTag(value) ? value : "belly-perfectstorm";
}

function mapRow(row: typeof bellyQuizLeads.$inferSelect): StoredBellyQuizLead {
  return {
    id: row.id,
    email: row.email,
    firstName: row.firstName,
    bellyType: asTag(row.bellyType),
    answersJson: row.answersJson,
    scoresJson: row.scoresJson,
    resultToken: row.resultToken,
    subscriberId: row.subscriberId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function createMemoryBellyQuizLeadStore(seed: StoredBellyQuizLead[] = []): BellyQuizLeadStore {
  const rows = seed.map((row) => ({ ...row }));
  let nextId = rows.reduce((max, row) => Math.max(max, row.id), 0) + 1;

  return {
    async findByEmail(email) {
      return rows.find((row) => row.email === normalizeEmail(email)) ?? null;
    },
    async findByToken(token) {
      return rows.find((row) => row.resultToken === token) ?? null;
    },
    async insert(lead) {
      const now = new Date();
      const stored: StoredBellyQuizLead = {
        ...lead,
        id: nextId++,
        email: normalizeEmail(lead.email),
        createdAt: now,
        updatedAt: now,
      };
      rows.push(stored);
      return { ...stored };
    },
    async update(id, patch) {
      const row = rows.find((item) => item.id === id);
      if (!row) throw new Error("Lead not found");
      Object.assign(row, patch, { updatedAt: new Date() });
      return { ...row };
    },
    async list() {
      return [...rows].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    },
  };
}

export async function drizzleBellyQuizLeadStore(): Promise<BellyQuizLeadStore> {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable — lead not saved");
  await ensureBellyQuizSchema(db);

  return {
    async findByEmail(email) {
      const [row] = await db
        .select()
        .from(bellyQuizLeads)
        .where(eq(bellyQuizLeads.email, normalizeEmail(email)))
        .limit(1);
      return row ? mapRow(row) : null;
    },
    async findByToken(token) {
      const [row] = await db.select().from(bellyQuizLeads).where(eq(bellyQuizLeads.resultToken, token)).limit(1);
      return row ? mapRow(row) : null;
    },
    async insert(lead) {
      const inserted = await db
        .insert(bellyQuizLeads)
        .values({
          email: normalizeEmail(lead.email),
          firstName: lead.firstName,
          bellyType: lead.bellyType,
          answersJson: lead.answersJson,
          scoresJson: lead.scoresJson,
          resultToken: lead.resultToken,
          subscriberId: lead.subscriberId,
        })
        .$returningId();
      const id = inserted[0]?.id;
      if (id == null) throw new Error("Lead insert failed");
      const [row] = await db.select().from(bellyQuizLeads).where(eq(bellyQuizLeads.id, id)).limit(1);
      if (!row) throw new Error("Lead insert failed");
      return mapRow(row);
    },
    async update(id, patch) {
      await db.update(bellyQuizLeads).set(patch).where(eq(bellyQuizLeads.id, id));
      const [row] = await db.select().from(bellyQuizLeads).where(eq(bellyQuizLeads.id, id)).limit(1);
      if (!row) throw new Error("Lead not found");
      return mapRow(row);
    },
    async list() {
      const rows = await db.select().from(bellyQuizLeads).orderBy(desc(bellyQuizLeads.createdAt));
      return rows.map(mapRow);
    },
  };
}

/** Score answers, persist the lead + Belly Type tag, and keep a stable report token. */
export async function saveBellyQuizLead(
  store: BellyQuizLeadStore,
  input: SaveBellyQuizLeadInput
): Promise<SaveBellyQuizLeadResult> {
  const email = normalizeEmail(input.email);
  const firstName = input.firstName.trim();
  if (!email.includes("@")) throw new Error("Please enter a valid email address.");
  if (!firstName) throw new Error("First name is required.");

  const scored = scoreBellyQuiz(input.answers);
  const answersJson = JSON.stringify(input.answers);
  const scoresJson = JSON.stringify(scored.scores);
  const existing = await store.findByEmail(email);

  if (existing) {
    const lead = await store.update(existing.id, {
      firstName,
      bellyType: scored.tag,
      answersJson,
      scoresJson,
    });
    return { lead, scored, created: false };
  }

  const lead = await store.insert({
    email,
    firstName,
    bellyType: scored.tag,
    answersJson,
    scoresJson,
    resultToken: nanoid(24),
    subscriberId: null,
  });
  return { lead, scored, created: true };
}

export async function attachBellyQuizSubscriber(
  store: BellyQuizLeadStore,
  leadId: number,
  subscriberId: number
): Promise<StoredBellyQuizLead> {
  return store.update(leadId, { subscriberId });
}

export async function addBellyQuizSubscriberSegment(email: string, firstName: string, tag: BellyTypeTag) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable — lead not saved");

  const normalizedEmail = normalizeEmail(email);
  const existingSub = await db.select().from(subscribers).where(eq(subscribers.email, normalizedEmail)).limit(1);

  const mergeSegments = (raw: string | null) => {
    let current: string[] = [];
    try {
      current = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(current)) current = [];
    } catch {
      current = [];
    }
    for (const segment of [BELLY_QUIZ_SEGMENT, tag]) {
      if (!current.includes(segment)) current.push(segment);
    }
    return current;
  };

  if (existingSub.length > 0) {
    const currentSegments = mergeSegments(existingSub[0].segments);
    await db
      .update(subscribers)
      .set({
        segments: JSON.stringify(currentSegments),
        firstName: firstName.trim() || existingSub[0].firstName,
      })
      .where(eq(subscribers.id, existingSub[0].id));
    return existingSub[0].id;
  }

  const inserted = await db
    .insert(subscribers)
    .values({
      email: normalizedEmail,
      firstName: firstName.trim() || null,
      segments: JSON.stringify([BELLY_QUIZ_SEGMENT, tag]),
    })
    .$returningId();
  return inserted[0]?.id ?? null;
}

export type BellyQuizAdminLead = StoredBellyQuizLead & {
  sequenceStatus: string | null;
  sequenceStep: number | null;
};

export async function listBellyQuizLeadsForAdmin(): Promise<BellyQuizAdminLead[]> {
  const db = await getDb();
  if (!db) return [];
  await ensureBellyQuizSchema(db);
  const store = await drizzleBellyQuizLeadStore();
  const leads = await store.list();

  const enrollments = await db
    .select()
    .from(sequenceEnrollments)
    .where(eq(sequenceEnrollments.sequenceId, BELLY_QUIZ_SEQUENCE_ID));

  return leads.map((lead) => {
    const enrollment = enrollments.find((row) => row.userId === lead.subscriberId);
    return {
      ...lead,
      sequenceStatus: enrollment?.status ?? null,
      sequenceStep: enrollment?.currentStepId ?? null,
    };
  });
}

export async function getBellyQuizLeadByEmail(email: string): Promise<StoredBellyQuizLead | null> {
  const store = await drizzleBellyQuizLeadStore();
  return store.findByEmail(email);
}
