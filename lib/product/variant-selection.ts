import type { ProductVariant } from "@/lib/supabase/types";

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

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** English for the Arabic option labels the catalogue uses; unknown labels
 *  are returned as-is rather than guessed. */
export function optionLabelEn(labelAr: string): string {
  const s = labelAr.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d))).trim();
  if (/^طقم\s*قطعتين$/.test(s)) return "2-piece set";
  const set = s.match(/^طقم\s*(\d+)\s*قطع$/);
  if (set) return `${set[1]}-piece set`;
  if (/^الشنطة\s*الكبيرة$/.test(s)) return "Large";
  if (/^الشنطة\s*(الوسط|الوسطى)$/.test(s)) return "Medium";
  if (/^الشنطة\s*الصغيرة$/.test(s)) return "Small";
  return labelAr.trim();
}

/** Display order: named options (sets first, as listed) then inches ascending. */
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
  return [...named.values(), ...[...sized.values()].sort((a, b) => a.inches! - b.inches!)];
}

/**
 * Resolve the option to show after the colour changes so the selection never
 * lands on a colour×option combination that doesn't exist (the H1 dead-end,
 * where `selectedVariant` becomes null and neither Add-to-cart nor Notify-me
 * renders).
 *
 * Rules, in order:
 *  1. The colour has no variants → keep `current`.
 *  2. The current option still exists for the new colour → keep it, respecting
 *     the shopper's intent. This holds even when that specific combination is
 *     out of stock: the variant still exists, so the Notify-me form shows
 *     instead of a dead-end.
 *  3. Otherwise the first option, in picker order, that is in stock for the
 *     colour — or, only when the colour is entirely sold out, the first one
 *     that exists (so a valid variant is still selected and Notify-me shows).
 */
export function resolveOptionForColor(
  variants: ReadonlyArray<OptionFields & Pick<ProductVariant, "color_hex" | "stock_qty">>,
  colorHex: string,
  current: string | null,
): string | null {
  const forColor = variants.filter((v) => v.color_hex === colorHex);
  if (forColor.length === 0) return current;
  if (forColor.some((v) => optionKey(v) === current)) return current;

  const order = variantOptions(variants).map((o) => o.key);
  const keysOf = (list: ReadonlyArray<OptionFields>) =>
    order.filter((k) => list.some((v) => optionKey(v) === k));

  const inStock = keysOf(forColor.filter(isVariantPurchasable));
  if (inStock.length > 0) return inStock[0];
  const any = keysOf(forColor);
  return any.length > 0 ? any[0] : optionKey(forColor[0]);
}

/** Cart-line labels for a named option (no inches); both null otherwise. */
export function namedOptionLabels(v: OptionFields): {
  size_label_ar: string | null;
  size_label_en: string | null;
} {
  const ar = v.size_inches == null ? v.size_label_ar?.trim() || null : null;
  return { size_label_ar: ar, size_label_en: ar ? optionLabelEn(ar) : null };
}
