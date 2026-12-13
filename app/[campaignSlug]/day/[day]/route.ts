import { NextResponse } from "next/server";
import { absoluteUrl } from "@shared/brand";
import { isCampaignSlug } from "@shared/campaigns";

/**
 * Email links: /<campaign>/day/<n>. With the iPhone app installed, iOS opens the app on that day
 * (see apple-app-site-association). Everyone else lands on the web page with that day highlighted.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ campaignSlug: string; day: string }> }) {
  const { campaignSlug, day } = await params;
  if (!isCampaignSlug(campaignSlug)) return new NextResponse("Not found", { status: 404 });
  const n = Number(day);
  const target = Number.isInteger(n) && n >= 1 && n <= 60 ? `/${campaignSlug}?day=${n}` : `/${campaignSlug}`;
  return NextResponse.redirect(absoluteUrl(target), 307);
}
