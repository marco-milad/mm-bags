/**
 * What a shopper asks about a luggage product — is it a set or a single
 * case, which pieces, how big, how many kilos — worked out once from the
 * catalogue row. The product page, its JSON-LD, the meta title and the price
 * list all read these facts, so they can't disagree.
 *
 * Numbers come from size-specs.ts; nothing here invents a size the row
 * doesn't state.
 */
import type { ProductVariant } from "@/lib/supabase/types";
import { toLatinDigits } from "./digits";
import { dimsText, isLuggageCollection, productLuggageSizes, type SizeSpec } from "./size-specs";
import type { VariantOption } from "./variant-selection";

export type LuggageInput = {
  collectionSlug: string | null | undefined;
  name_ar: string;
  name_en: string;
  description_ar?: string | null;
  dimensions?: string | null;
  product_variants: ReadonlyArray<
    Pick<ProductVariant, "size_inches" | "size_label_ar" | "is_set">
  >;
};

/** Plain data, so the server page can hand it to client components. */
export type LuggageFacts = {
  /** "mixed" = the same model sold as sets and as single cases. */
  kind: "set" | "single" | "mixed";
  /** Suitcase sizes, ascending; empty when the row doesn't state any. */
  sizes: SizeSpec[];
  /** Piece counts of the sets on sale, ascending: [3, 5]. */
  setPieces: number[];
  /** What a bigger set adds to the suitcases, when the description says so. */
  extras: { count: number; ar: string; en: string } | null;
};

/** "طقم ٥ قطع" → 5, "طقم قطعتين" → 2, "3-Piece Travel Set" → 3. */
export function pieceCount(text: string | null | undefined): number | null {
  const s = toLatinDigits(text ?? "");
  if (/قطعتين/.test(s)) return 2;
  const m = s.match(/(\d+)\s*قطع/) ?? s.match(/(\d+)[\s-]*piece/i);
  return m ? Number(m[1]) : null;
}

const isSetLabel = (label: string | null | undefined) => /^\s*طقم/.test(label ?? "");

/** Null for anything that isn't a suitcase (including the packing cubes,
 *  which are filed under a luggage collection). */
export function luggageFacts(p: LuggageInput): LuggageFacts | null {
  if (!isLuggageCollection(p.collectionSlug)) return null;
  const sizes = productLuggageSizes(p);
  if (sizes.length === 0 && !/شنط|طقم سفر/.test(p.name_ar)) return null;

  const hasSingles = p.product_variants.some((v) => v.size_inches != null && !v.is_set);
  const setVariants = p.product_variants.filter(
    (v) => v.size_inches == null && (v.is_set || isSetLabel(v.size_label_ar)),
  );
  // The two-piece sets carry neither the flag nor a label, only the name.
  const namedSet = !hasSingles && /طقم|\bset\b/i.test(`${p.name_ar} ${p.name_en}`);
  const hasSets = setVariants.length > 0 || namedSet;

  const counts = new Set<number>();
  for (const v of setVariants) {
    const n = pieceCount(v.size_label_ar);
    if (n) counts.add(n);
  }
  if (hasSets && counts.size === 0) {
    const n = pieceCount(p.name_ar) ?? pieceCount(p.name_en) ?? sizes.length;
    if (n > 1) counts.add(n);
  }

  const about = p.description_ar ?? "";
  const extras = /شنطتين\s+صغير/.test(about)
    ? { count: 2, ar: "شنطتين صغيرين", en: "two small bags" }
    : /travel\s*case/i.test(about)
      ? { count: 1, ar: "شنطة Travel case", en: "a travel case" }
      : null;

  return {
    kind: hasSets ? (hasSingles ? "mixed" : "set") : "single",
    sizes,
    setPieces: [...counts].sort((a, b) => a - b),
    extras,
  };
}

/**
 * The pieces of a `count`-piece set: "الطقم: 22 + 26 + 30 بوصة". When the set
 * has more pieces than there are suitcase sizes, only the suitcases are
 * named — plus the rest when the product's description says what they are.
 * Null when the pieces aren't known.
 */
export function setPiecesText(facts: LuggageFacts, count: number, isAr: boolean): string | null {
  const { sizes, extras } = facts;
  if (sizes.length < 2 || count < sizes.length) return null;
  const list = sizes.map((s) => s.inches).join(" + ");
  if (count === sizes.length) return isAr ? `الطقم: ${list} بوصة` : `The set: ${list} inch`;
  const rest = extras && count === sizes.length + extras.count ? extras : null;
  return isAr
    ? `شنط السفر في الطقم: ${list} بوصة${rest ? `، ومعاهم ${rest.ar}` : ""}`
    : `Suitcases in the set: ${list} inch${rest ? `, plus ${rest.en}` : ""}`;
}

/**
 * The line under the size picker for the selected option. `option` is null
 * for products with nothing to pick (most travel sets), where the set's
 * pieces still answer the question.
 */
export function optionHint(
  facts: LuggageFacts | null,
  option: VariantOption | null,
  isAr: boolean,
): string | null {
  if (!facts) return null;
  if (option && option.inches !== null) {
    const s = facts.sizes.find((x) => x.inches === option.inches);
    if (!s) return null;
    return isAr
      ? `مقاس ${s.inches}: حوالي ${dimsText(s)} سم · بتشيل لحد ${s.maxKg} كيلو تقريبًا`
      : `${s.inches}-inch: about ${dimsText(s)} cm · packs up to about ${s.maxKg} kg`;
  }
  if (option) {
    const count = isSetLabel(option.ar) ? pieceCount(option.ar) : null;
    return count ? setPiecesText(facts, count, isAr) : null;
  }
  return facts.kind === "set" && facts.setPieces.length === 1
    ? setPiecesText(facts, facts.setPieces[0], isAr)
    : null;
}

/** "3 قطع" / "قطعتين", for lists of the sets on sale. */
export function piecesLabel(count: number, isAr: boolean): string {
  if (!isAr) return `${count}-piece set`;
  return count === 2 ? "قطعتين" : `${count} قطع`;
}
