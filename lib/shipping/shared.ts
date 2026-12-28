/**
 * Shipping rules shared by the browser and the server (no I/O here — the
 * zone rows come from lib/shipping/zones.ts, server-only).
 *
 * Since 2026-12-28 (owner) there is a distribution centre in Cairo:
 * - Cairo and Giza: delivered the same day, within hours of confirming the
 *   order. Every other governorate: within 1–2 days.
 * - The shipping price is NOT added at checkout any more. The owner agrees
 *   it with the shopper on the confirmation call and sets it on the order
 *   in admin (orders.shipping_fee stays NULL until then; 0 = free).
 * - Rates are low (most governorates LE 150 or less) and there is no
 *   cash-collection fee. Prices are not shown to shoppers: the owner quotes
 *   them. The area table (admin /admin/shipping) is his reference.
 * - Free shipping from FREE_SHIPPING_THRESHOLD still stands.
 */

export const COURIER_NAME = "Urgent";

/** Every governorate outside FAST_GOVERNORATES: 1–2 days. */
export const DELIVERY_DAYS_MIN = 1;
export const DELIVERY_DAYS_MAX = 2;
/** The same window in hours, counted from the courier pickup (orders.shipped_at). */
export const DELIVERY_HOURS_MIN = DELIVERY_DAYS_MIN * 24;
export const DELIVERY_HOURS_MAX = DELIVERY_DAYS_MAX * 24;

/**
 * Served from the Cairo distribution centre: the same day, within hours of
 * confirming the order. Cairo and Giza only (owner, 2026-12-28). To add a
 * governorate, add its code here and every page follows.
 */
export const FAST_GOVERNORATES: ReadonlyArray<string> = ["cairo", "giza"];
export const FAST_AREA_AR = "القاهرة والجيزة";
export const FAST_AREA_EN = "Cairo and Giza";
/** Owner, 2026-12-28: shipping stays at or under this for most governorates. Said in the FAQ only; the real price is agreed on the call. */
export const TYPICAL_SHIPPING_MAX = 150;

export const DISTRIBUTION_CENTRE_AR = "مركز توزيع في القاهرة";
export const DISTRIBUTION_CENTRE_EN = "a distribution centre in Cairo";

export function isFastGovernorate(code: string | null | undefined): boolean {
  return !!code && FAST_GOVERNORATES.includes(code);
}

/** One line for banners, product pages and meta copy. */
export function deliverySummary(isAr: boolean): string {
  return isAr
    ? `${FAST_AREA_AR} في نفس اليوم، وباقي المحافظات خلال يوم أو اتنين`
    : `Same day in ${FAST_AREA_EN}, 1–2 days to the rest of Egypt`;
}

/** The delivery promise for one governorate (checkout, tracking, review). */
export function deliveryPromise(governorateCode: string | null | undefined, isAr: boolean): string {
  if (isFastGovernorate(governorateCode)) {
    return isAr
      ? "بيوصلك في نفس اليوم، خلال ساعات من تأكيد الطلب معاك."
      : "Arrives the same day, within hours of confirming the order with you.";
  }
  return isAr
    ? "بيوصلك خلال يوم أو اتنين من تأكيد الطلب معاك."
    : "Arrives within 1–2 days of confirming the order with you.";
}

/** Where a shipping price used to be: agreed on the confirmation call. */
export function shippingToConfirmLabel(isAr: boolean): string {
  return isAr ? "بنحدده معاك عند التأكيد" : "Agreed when we confirm";
}

/** The note under a total that has no shipping in it yet. */
export function shippingFeeNote(isAr: boolean): string {
  return isAr
    ? "الشحن مش محسوب في الإجمالي: بنتفق على سعره معاك لما نكلمك نأكد الطلب. أسعار الشحن عندنا بسيطة، ومفيش رسوم تحصيل."
    : "Shipping isn't in this total: we agree its price with you when we call to confirm the order. Our shipping rates are low, with no cash-collection fee.";
}

/**
 * How to show an order's stored shipping_fee. NULL = not agreed yet (every
 * order since 2026-12-28 until the owner sets it), 0 = free.
 */
export function orderShippingText(
  fee: number | null | undefined,
  isAr: boolean,
  format: (n: number) => string,
): string {
  if (fee === null || fee === undefined) return shippingToConfirmLabel(isAr);
  return Number(fee) === 0 ? (isAr ? "مجاني" : "Free") : format(Number(fee));
}

/** LEGACY: orders placed before 2026-12-28 carry it; new orders carry none.
 *  The courier's COD collection fee: 30 for up to 1,000, then 5 for every
 *  started 1,000 above that (1,500 → 35, 2,000 → 35, 2,001 → 40). */
export const COD_FEE_BASE = 30;
export const COD_FEE_STEP = 5;
export const COD_FEE_BAND = 1000;

export type ShippingZone = {
  id: string;
  code: string;
  governorate_code: string;
  name_ar: string;
  name_en: string;
  fee: number;
  sort_order: number;
};

/** Fee for collecting `amount` in cash (0 for nothing to collect). */
export function collectionFeeFor(amount: number): number {
  if (!(amount > 0)) return 0;
  const bands = Math.max(0, Math.ceil((amount - COD_FEE_BAND) / COD_FEE_BAND));
  return COD_FEE_BASE + COD_FEE_STEP * bands;
}

/**
 * COD fee for an order whose total before the fee is `base`. The courier
 * collects the fee too, so it can push the collected amount over a band
 * (995 + 30 = 1,025 → 35). One step settles it: the fee grows by at most 5
 * and a band is 1,000 wide.
 */
export function codFeeFor(base: number): number {
  const first = collectionFeeFor(base);
  return Math.max(first, collectionFeeFor(base + first));
}

/** Zones of one governorate, in display order. */
export function zonesFor(
  zones: ReadonlyArray<ShippingZone>,
  governorateCode: string | undefined | null,
): ShippingZone[] {
  if (!governorateCode) return [];
  return zones
    .filter((z) => z.governorate_code === governorateCode)
    .sort((a, b) => a.sort_order - b.sort_order);
}

export function zoneName(zone: Pick<ShippingZone, "name_ar" | "name_en">, locale: string): string {
  return locale === "ar" ? zone.name_ar : zone.name_en;
}

/** Cheapest and dearest active zone fee (for copy and structured data). */
export function feeRange(zones: ReadonlyArray<Pick<ShippingZone, "fee">>): { min: number; max: number } | null {
  if (zones.length === 0) return null;
  const fees = zones.map((z) => Number(z.fee));
  return { min: Math.min(...fees), max: Math.max(...fees) };
}

const HOUR_MS = 60 * 60 * 1000;

/** Latest expected delivery moment for an order handed over at `shippedAt`. */
export function deliveryDeadline(shippedAt: string | Date): Date {
  return new Date(new Date(shippedAt).getTime() + DELIVERY_HOURS_MAX * HOUR_MS);
}

/** YYYY-MM-DD of `date` in Cairo — for cod_tracking.estimated_delivery. */
export function cairoDateISO(date: Date): string {
  // en-CA formats as YYYY-MM-DD.
  return date.toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
}
