import { absoluteUrl } from "@shared/brand";
import { buildReminderIcs, dayUnlockAt, isCampaignSlug, reminderPlan, summarizeCampaign } from "@shared/campaigns";

/** GET /<campaign>/calendar.ics: daily "open today's gift" reminders for the days still to come. */
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ campaignSlug: string }> }) {
  const { campaignSlug } = await params;
  const notFound = () => new Response("Not found", { status: 404 });
  if (!isCampaignSlug(campaignSlug)) return notFound();
  const { getDb } = await import("@/server/db");
  const { loadCampaignBySlug } = await import("@/server/campaigns");
  const db = await getDb();
  const loaded = db ? await loadCampaignBySlug(db, campaignSlug) : null;
  if (!loaded?.campaign.isActive) return notFound();

  const now = new Date();
  // Only day numbers and unlock times are used: no gift content goes into the file.
  const days = loaded.days
    .filter((d) => !d.isBonus)
    .map((d) => {
      const unlockAt = dayUnlockAt(loaded.campaign, d.dayNumber);
      return { dayNumber: d.dayNumber, isBonus: false as const, unlocked: false as const, unlockAt: unlockAt.toISOString(), teaser: "", open: unlockAt <= now };
    })
    .filter((d) => !d.open)
    .map(({ open: _open, ...d }) => d);
  const plan = reminderPlan({ campaign: summarizeCampaign(loaded.campaign, loaded.days, now), days });
  if (!plan) return new Response("All of this calendar's gifts are already open.", { status: 410 });

  const ics = buildReminderIcs(loaded.campaign.slug, loaded.campaign.title, absoluteUrl(`/${loaded.campaign.slug}`), plan, now);
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `inline; filename="${loaded.campaign.slug}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
