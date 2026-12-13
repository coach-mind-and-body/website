import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DM_Serif_Display, Nunito_Sans } from "next/font/google";
import { isCampaignSlug } from "@shared/campaigns";
import { BRAND, absoluteUrl } from "@shared/brand";
import CampaignLandingClient from "./CampaignLandingClient";

/**
 * Seasonal campaign landing page, by slug (e.g. /12-days-of-christmas).
 * Real routes always win over this one; any slug that isn't an active
 * campaign in admin is a normal 404.
 */
export const dynamic = "force-dynamic";

const display = DM_Serif_Display({ subsets: ["latin"], weight: "400", display: "swap", variable: "--font-cmp-display" });
const body = Nunito_Sans({ subsets: ["latin"], weight: ["400", "700", "800"], display: "swap", variable: "--font-cmp-body" });

type Params = { campaignSlug: string };

async function findActiveCampaign(slug: string) {
  if (!isCampaignSlug(slug)) return null;
  try {
    const { getDb } = await import("@/server/db");
    const { loadCampaignBySlug } = await import("@/server/campaigns");
    const db = await getDb();
    if (!db) return null;
    const loaded = await loadCampaignBySlug(db, slug);
    return loaded?.campaign.isActive ? loaded.campaign : null;
  } catch (err) {
    console.error("[campaign page] lookup failed:", err);
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { campaignSlug } = await params;
  const campaign = await findActiveCampaign(campaignSlug);
  if (!campaign) return {};
  const title = `${campaign.title} | Free Daily Gifts from Mind and Body Reset`;
  const description =
    campaign.subtitle ?? "A free gift every day from Lee Anne: cheat sheets, recipes and simple tools for midlife women.";
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: `/${campaign.slug}` },
    openGraph: { title, description, url: `/${campaign.slug}`, type: "website" },
    twitter: { card: "summary_large_image", title, description },
    // Safari's app banner: "Open" hands this link to the app, which opens the gift calendar.
    itunes: { appId: BRAND.appStoreId, appArgument: absoluteUrl(`/${campaign.slug}/day/today`) },
  };
}

export default async function CampaignPage({ params }: { params: Promise<Params> }) {
  const { campaignSlug } = await params;
  const campaign = await findActiveCampaign(campaignSlug);
  if (!campaign) notFound();
  return (
    <div className={`${display.variable} ${body.variable}`}>
      <CampaignLandingClient slug={campaign.slug} />
    </div>
  );
}
