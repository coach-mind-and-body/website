/** 6-week RECLAIM / 6 Habits list price and New Year's Kickstart. */
export const RECLAIM_LIST_PRICE = 1200;
export const RECLAIM_KICKSTART_PRICE = 597;
export const RECLAIM_DEPOSIT = 200;
export const BELLY_RESET_PRICE_CENTS = 999;
export const BELLY_RESET_PRICE_USD = 9.99;
export const KICKSTART_NAME = "New Year's Kickstart";

export type ReclaimQuote = {
  kickstart: boolean;
  fullPrice: number;
  depositPrice: number;
  balancePrice: number;
  fullCents: number;
  depositCents: number;
  balanceCents: number;
};

export function reclaimQuote(kickstart: boolean): ReclaimQuote {
  const fullPrice = kickstart ? RECLAIM_KICKSTART_PRICE : RECLAIM_LIST_PRICE;
  const depositPrice = RECLAIM_DEPOSIT;
  const balancePrice = fullPrice - depositPrice;
  return {
    kickstart,
    fullPrice,
    depositPrice,
    balancePrice,
    fullCents: fullPrice * 100,
    depositCents: depositPrice * 100,
    balanceCents: balancePrice * 100,
  };
}

export function formatUsd(amount: number): string {
  return `$${amount.toLocaleString("en-US")}`;
}
