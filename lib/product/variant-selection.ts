import type { ProductVariant } from "@/lib/supabase/types";
import { toLatinDigits } from "./digits";

/**
 * A variant is purchasable when it exists and has stock. Product-level
 * active state is already enforced upstream (the PDP only renders for active
 * products) and variants carry no separate active flag, so stock is the only
 * storefront gate here — the same definition `pickInitialVariant` and the
 * swatch/size "stocked" checks already use.
 */
export function isVariantPurchasable(v: Pick<ProductVariant, "stock_qty">): boolean {
  return (v.stock_qty ?? 0) > 0;
}

/**
 * The second picker axis ("option"). A variant is either a single case with
 * a size in inches, or a set / sized-by-name piece with only `size_label_ar`
 * ("طقم ٣ قطع", "الشنطة الكبيرة"). Keying on inches alone made every
 * label-only variant of a colour collapse into one: a Milano with a 5-piece
 * set, a 3-piece set and 22/26/30 singles could never sell the 3-piece set.
 */
type OptionFields = Pick<ProductVariant, "size_inches" | "size_label_ar">;

export function optionKey(v: OptionFields): string | null {
  if (typeof v.size_inches === "number") return `in:${v.size_inches}`;
  const label = v.size_label_ar?.trim();
  return label ? `lbl:${label}` : null;
}

export type VariantOption = {
  key: string;
  /** Set for size-in-inches options; null for set / named options. */
  inches: number | null;
  ar: string;
  en: string;
};

/** English for the Arabic option labels the catalogue uses; unknown labels
 *  are returned as-is rather than guessed. */
export function optionLabelEn(labelAr: string): string {
  const s = toLatinDigits(labelAr).trim();
  if (/^طقم\s*قطعتين$/.test(s)) return "2-piece set";
  const set = s.match(/^طقم\s*(\d+)\s*قطع$/);
  if (set) return `${set[1]}-piece set`;
  if (/^الشنطة\s*الكبيرة$/.test(s)) return "Large";
  if (/^الشنطة\s*(الوسط|الوسطى)$/.test(s)) return "Medium";
  if (/^الشنطة\s*الصغيرة$/.test(s)) return "Small";
  return labelAr.trim();
}

/** Small → medium → large for pieces sized by name; 0 keeps listing order. */
const NAMED_SIZES = [/الصغيرة/, /الوسط/, /الكبيرة/];
function namedRank(labelAr: string): number {
  const i = NAMED_SIZES.findIndex((re) => re.test(labelAr));
  return i + 1;
}

/**
 * Display order: named options as listed (sets), then the ones sized by name
 * small to large (the database returns variants added together in no fixed
 * order), then inches ascending.
 */
export function variantOptions(variants: ReadonlyArray<OptionFields>): VariantOption[] {
  const named = new Map<string, VariantOption>();
  const sized = new Map<number, VariantOption>();
  for (const v of variants) {
    const key = optionKey(v);
    if (!key) continue;
    if (typeof v.size_inches === "number") {
      if (!sized.has(v.size_inches)) {
        const label = `${v.size_inches}"`;
        sized.set(v.size_inches, { key, inches: v.size_inches, ar: label, en: label });
      }
    } else if (!named.has(key)) {
      const ar = v.size_label_ar!.trim();
      named.set(key, { key, inches: null, ar, en: optionLabelEn(ar) });
    }
  }
  return [
    ...[...named.values()].sort((a, b) => namedRank(a.ar) - namedRank(b.ar)),
    ...[...sized.values()].sort((a, b) => a.inches! - b.inches!),
  ];
}

/**
 * Resolve the option to show after the colour changes so the selection never
 * lands on a colour×option combination that doesn't exist (the H1 dead-end,
 * where `selectedVariant` becomes null and neither Add-to-cart nor Notify-me
 * renders).
 *
 * Rules, in order:
 *  1. The colour has no variants → keep `current`.
 *  2. The current option is in stock for the new colour → keep it.
 *  3. Otherwise an option that is in stock for the colour. Staying on a
 *     sold-out one read as "this colour is gone" while its other set was on
 *     the shelf. Same kind first (a set for a set, a single case for a single
 *     case, the closest size), then picker order. The page says it switched
 *     (optionSwitchNote), and the sold-out option stays tappable for
 *     Notify-me.
 *  4. The colour is entirely sold out → keep the current option when it
 *     exists, else the first that does, so a valid variant is still selected
 *     and Notify-me shows.
 */
export function resolveOptionForColor(
  variants: ReadonlyArray<OptionFields & Pick<ProductVariant, "color_hex" | "stock_qty">>,
  colorHex: string,
  current: string | null,
): string | null {
  const forColor = variants.filter((v) => v.color_hex === colorHex);
  if (forColor.length === 0) return current;
  const exists = forColor.some((v) => optionKey(v) === current);
  if (forColor.some((v) => optionKey(v) === current && isVariantPurchasable(v))) return current;

  const options = variantOptions(variants);
  const offered = (list: ReadonlyArray<OptionFields>) =>
    options.filter((o) => list.some((v) => optionKey(v) === o.key));

  const inStock = offered(forColor.filter(isVariantPurchasable));
  if (inStock.length > 0) {
    const from = options.find((o) => o.key === current);
    if (!from) return inStock[0].key;
    const sameKind = inStock.filter((o) => (o.inches === null) === (from.inches === null));
    if (sameKind.length === 0) return inStock[0].key;
    if (from.inches === null) return sameKind[0].key;
    const gap = (o: VariantOption) => Math.abs(o.inches! - from.inches!);
    return sameKind.reduce((best, o) => (gap(o) < gap(best) ? o : best)).key;
  }
  if (exists) return current;
  const any = offered(forColor);
  return any.length > 0 ? any[0].key : optionKey(forColor[0]);
}

/**
 * The line shown when picking a colour moved the shopper to another option
 * (see resolveOptionForColor); null when nothing was switched.
 */
export function optionSwitchNote(
  variants: ReadonlyArray<OptionFields & Pick<ProductVariant, "color_hex">>,
  colorHex: string,
  from: string | null,
  to: string | null,
  isAr: boolean,
): string | null {
  if (from === to) return null;
  const options = variantOptions(variants);
  const a = options.find((o) => o.key === from);
  const b = options.find((o) => o.key === to);
  if (!a || !b) return null;
  const soldOut = variants.some((v) => v.color_hex === colorHex && optionKey(v) === from);
  if (isAr) {
    const name = (o: VariantOption) => (o.inches !== null ? `مقاس ${o.inches}` : o.ar);
    return `${name(a)} ${soldOut ? "خلصان" : "مش موجود"} في اللون ده، فاخترنالك ${name(b)}`;
  }
  const name = (o: VariantOption) => (o.inches !== null ? `${o.inches}-inch` : o.en);
  return `The ${name(a)} ${soldOut ? "is sold out" : "doesn't come"} in this colour, so we picked the ${name(b)}`;
}

/** Cart-line labels for a named option (no inches); both null otherwise. */
export function namedOptionLabels(v: OptionFields): {
  size_label_ar: string | null;
  size_label_en: string | null;
} {
  const ar = v.size_inches == null ? v.size_label_ar?.trim() || null : null;
  return { size_label_ar: ar, size_label_en: ar ? optionLabelEn(ar) : null };
}
