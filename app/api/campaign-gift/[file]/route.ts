import { handleCampaignGiftRequest } from "@/server/campaigns";

export const dynamic = "force-dynamic";

/** Same gift download as /api/campaign-gift; the last part of the path is the file's name. */
export function GET(req: Request) {
  return handleCampaignGiftRequest(req);
}
