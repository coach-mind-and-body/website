import { eq, or } from "drizzle-orm";
import {
  seasonalCampaignSignups,
  seasonalCampaigns,
  userChallenges,
} from "../drizzle/schema";
import { CHRISTMAS_SLUG } from "@shared/campaigns";
import { evaluateKickstartEligibility } from "@shared/kickstartEligibility";
import { getDb } from "./db";
import { ensureBellyResetSchema } from "./ensureBellyResetSchema";
import {
  bellyResetChristmasKickstart,
  bellyResetRampSignups,
  bellyResetSignups,
} from "./bellyResetTables";
import { challengeGroupMembers } from "./challengeHubTables";
import { isKickstartOfferEnded, resolveKickstartOffer } from "./bellyReset";

export type KickstartEligibleUser = {
  id?: number | null;
  email?: string | null;
};

export type KickstartEligibility = {
  eligible: boolean;
  offerEnded: boolean;
  tokenOk: boolean;
  token?: string;
  tokenReason?: "missing" | "wrong-person" | "used" | "unpaid" | "expired";
  source?:
    | "token"
    | "twelve-days"
    | "belly-reset"
    | "warmup"
    | "seasonal-campaign"
    | "app-challenge"
    | "challenge-group"
    | "christmas-kickstart";
};

function normEmail(email: string | null | undefined): string {
  return (email ?? "").toLowerCase().trim();
}

async function readyDb() {
  const db = await getDb();
  if (!db) return null;
  await ensureBellyResetSchema(db);
  return db;
}

async function firstMatch<T>(rows: T[]): Promise<T | undefined> {
  return rows[0];
}

/**
 * Server-side Kickstart check. Never trust a client price.
 * Anyone who joined a Mind and Body Reset challenge gets $597 until the deadline.
 * Existing /enroll?kickstart=TOKEN links still work.
 */
export async function isKickstartEligible(
  user: KickstartEligibleUser | null | undefined,
  opts?: { token?: string | null }
): Promise<KickstartEligibility> {
  const email = normEmail(user?.email);
  const userId = user?.id ?? null;
  const token = opts?.token?.trim() || "";
  const offerEnded = await isKickstartOfferEnded();

  let tokenOk = false;
  let tokenReason: KickstartEligibility["tokenReason"];
  let resolvedToken: string | undefined;
  if (token) {
    const offer = await resolveKickstartOffer({ token, email: email || undefined });
    if (offer.ok) {
      tokenOk = true;
      resolvedToken = offer.token;
    } else {
      tokenReason = offer.reason;
    }
  }

  if (offerEnded) {
    return { eligible: false, offerEnded: true, tokenOk: false, tokenReason: token ? "expired" : tokenReason };
  }

  const db = await readyDb();
  let twelveDays = false;
  let bellyResetPaid = false;
  let warmup = false;
  let otherSeasonalCampaign = false;
  let appChallenge = false;
  let challengeGroup = false;
  let christmasKickstartRow = false;

  if (db && (email || userId)) {
    if (email) {
      const [paid] = await db
        .select({ paidAt: bellyResetSignups.paidAt })
        .from(bellyResetSignups)
        .where(eq(bellyResetSignups.email, email))
        .limit(1);
      bellyResetPaid = !!paid?.paidAt;

      const [ramp] = await db
        .select({ id: bellyResetRampSignups.id })
        .from(bellyResetRampSignups)
        .where(eq(bellyResetRampSignups.email, email))
        .limit(1);
      warmup = !!ramp;

      const [christmas] = await db
        .select({ id: bellyResetChristmasKickstart.id })
        .from(bellyResetChristmasKickstart)
        .where(eq(bellyResetChristmasKickstart.email, email))
        .limit(1);
      christmasKickstartRow = !!christmas;
    }

    const seasonal = await db
      .select({
        slug: seasonalCampaigns.slug,
        email: seasonalCampaignSignups.email,
        userId: seasonalCampaignSignups.userId,
      })
      .from(seasonalCampaignSignups)
      .innerJoin(seasonalCampaigns, eq(seasonalCampaigns.id, seasonalCampaignSignups.campaignId))
      .where(
        email && userId
          ? or(eq(seasonalCampaignSignups.email, email), eq(seasonalCampaignSignups.userId, userId))
          : email
            ? eq(seasonalCampaignSignups.email, email)
            : eq(seasonalCampaignSignups.userId, userId!)
      );
    for (const row of seasonal) {
      if (row.slug === CHRISTMAS_SLUG) twelveDays = true;
      else otherSeasonalCampaign = true;
    }

    const challengeRows = await db
      .select({ id: userChallenges.id })
      .from(userChallenges)
      .where(
        email && userId
          ? or(eq(userChallenges.email, email), eq(userChallenges.userId, userId))
          : email
            ? eq(userChallenges.email, email)
            : eq(userChallenges.userId, userId!)
      )
      .limit(1);
    appChallenge = !!(await firstMatch(challengeRows));

    const groupRows = await db
      .select({ id: challengeGroupMembers.id })
      .from(challengeGroupMembers)
      .where(
        email && userId
          ? or(eq(challengeGroupMembers.email, email), eq(challengeGroupMembers.userId, userId))
          : email
            ? eq(challengeGroupMembers.email, email)
            : eq(challengeGroupMembers.userId, userId!)
      )
      .limit(1);
    challengeGroup = !!(await firstMatch(groupRows));
  }

  const eligible = evaluateKickstartEligibility({
    offerEnded,
    tokenOk,
    twelveDays,
    bellyResetPaid,
    warmup,
    otherSeasonalCampaign,
    appChallenge,
    challengeGroup,
    christmasKickstartRow,
  });

  let source: KickstartEligibility["source"];
  if (tokenOk) source = "token";
  else if (twelveDays) source = "twelve-days";
  else if (bellyResetPaid) source = "belly-reset";
  else if (warmup) source = "warmup";
  else if (otherSeasonalCampaign) source = "seasonal-campaign";
  else if (appChallenge) source = "app-challenge";
  else if (challengeGroup) source = "challenge-group";
  else if (christmasKickstartRow) source = "christmas-kickstart";

  return {
    eligible,
    offerEnded,
    tokenOk,
    token: resolvedToken,
    tokenReason,
    source,
  };
}
