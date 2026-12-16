/**
 * Luggage pricing rules the owner set while reviewing travel-bag prices.
 * Used by the one-off scripts that write prices; nothing at runtime reads
 * them, the database holds the result.
 */

/**
 * Owner, 2026-12-16: every BS model sells under the brand's own store
 * (bsbags-eg.com). A set is EGP 200 under; the suitcases sold alone are
 * 50 / 75 / 75 under (small / medium / large), so the three bought one by
 * one are also 200 under. The small travel-case bags: the 2-piece set 100
 * under, each bag 50.
 */
export const BS_SET_CUT = 200;
export const BS_SINGLE_CUTS = [50, 75, 75] as const;
export const BS_SMALL_SET_CUT = 100;
export const BS_SMALL_PIECE_CUT = 50;

/**
 * Suitcases sold alone where there is no BS price for them: the Milano
 * silicone singles' share of its 3-piece set (999 / 1450 / 1750 of 3450),
 * small 29%, medium 42%, large 50.7%, to the nearest 25 (owner, 2026-12-15).
 */
export const SINGLE_SHARES = [0.29, 0.42, 0.507] as const;

export const round25 = (x: number) => Math.round(x / 25) * 25;

export function singlePrices(setPrice: number): number[] {
  return SINGLE_SHARES.map((s) => round25(setPrice * s));
}

/**
 * Keeps the store's usual price endings (…00, …25, …50, …75, …49, …99) and
 * moves anything else to the nearest 25: BS 3,874 − 200 = 3,674 → 3,675.
 */
export function tidyPrice(x: number): number {
  return x % 25 === 0 || x % 50 === 49 ? x : round25(x);
}
