import { handleCampaignGiftRequest } from "@/server/campaigns";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  return handleCampaignGiftRequest(req);
}
