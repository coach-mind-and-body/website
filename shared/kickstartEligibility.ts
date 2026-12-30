/** Pure Kickstart eligibility. Deadline always wins. Token links stay valid until then. */
export type KickstartParticipation = {
  offerEnded: boolean;
  tokenOk: boolean;
  twelveDays: boolean;
  bellyResetPaid: boolean;
  warmup: boolean;
  otherSeasonalCampaign: boolean;
  appChallenge: boolean;
  challengeGroup: boolean;
  christmasKickstartRow: boolean;
};

export function evaluateKickstartEligibility(flags: KickstartParticipation): boolean {
  if (flags.offerEnded) return false;
  return (
    flags.tokenOk ||
    flags.twelveDays ||
    flags.bellyResetPaid ||
    flags.warmup ||
    flags.otherSeasonalCampaign ||
    flags.appChallenge ||
    flags.challengeGroup ||
    flags.christmasKickstartRow
  );
}

export const KICKSTART_CHALLENGE_PRICE_COPY = "Challenge price, ends Jan 29";
export const KICKSTART_GENTLE_DEADLINE =
  "This challenge price stays open through Friday, January 29 at 11:59 PM Mountain.";
