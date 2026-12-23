/**
 * One source for "how big is it, and how many kilos does it take" per
 * suitcase size. Used by product pages, the FAQ (+ its JSON-LD), the guides,
 * the size quiz and llms.txt, so every place gives the same answer.
 *
 * Weight: how much you can pack, approximately. The 22/26/30 figures are the
 * owner's (2026-12-13); 20/24/28 sit between them, in line with what Egyptian
 * sellers and Argos publish for those sizes.
 *
 * Dimensions: height × width × depth in cm INCLUDING wheels, approximate
 * (±2 cm by model). 20" is our own measured Milano; the rest come from
 * published figures for the same sizes (Milano sets on Egyptian stores,
 * Xiaomi and American Tourister specs), checked 2026-12-13. Replace them with
 * a tape measurement when we have one: this table is the only place to edit.
 *
 * 18/19/23/27/32" only exist as pieces of a few sets. 19, 23 and 27 sit
 * between their neighbours here; 18 and 32 follow the range sellers publish
 * (18": 45-58 cm tall, 32": 81-86 cm tall, checked 2026-12-17). Their kilos
 * continue the same steps; the owner approved them on 2026-12-17.
 */
import { toLatinDigits } from "./digits";

/** The shelf sizes the guides, the FAQ and the size quiz talk about. */
export const LUGGAGE_INCHES = [20, 22, 24, 26, 28, 30] as const;
export type LuggageInches = (typeof LUGGAGE_INCHES)[number];

/** Every size a product can come in: the shelf sizes plus the odd ones. */
export const PRODUCT_INCHES = [18, 19, 20, 22, 23, 24, 26, 27, 28, 30, 32] as const;
export type ProductInches = (typeof PRODUCT_INCHES)[number];

export type SizeSpec = {
  inches: ProductInches;
  /** Shelf name shoppers use. */
  nameAr: string;
  nameEn: string;
  heightCm: number;
  widthCm: number;
  depthCm: number;
  /** Pack up to about this many kilos. */
  maxKg: number;
  tripAr: string;
  tripEn: string;
};

const SPECS: Record<ProductInches, SizeSpec> = {
  18: {
    inches: 18, nameAr: "كابينة صغيرة", nameEn: "Small cabin",
    heightCm: 50, widthCm: 34, depthCm: 20, maxKg: 8,
    tripAr: "1–3 أيام", tripEn: "1–3 days",
  },
  19: {
    inches: 19, nameAr: "كابينة", nameEn: "Cabin",
    heightCm: 53, widthCm: 36, depthCm: 21, maxKg: 9,
    tripAr: "1–3 أيام", tripEn: "1–3 days",
  },
  20: {
    inches: 20, nameAr: "كابينة", nameEn: "Cabin",
    heightCm: 55, widthCm: 38, depthCm: 22, maxKg: 10,
    tripAr: "1–4 أيام", tripEn: "1–4 days",
  },
  22: {
    inches: 22, nameAr: "صغيرة", nameEn: "Small",
    heightCm: 59, widthCm: 36, depthCm: 23, maxKg: 12,
    tripAr: "3–4 أيام", tripEn: "3–4 days",
  },
  23: {
    inches: 23, nameAr: "وسط", nameEn: "Medium",
    heightCm: 62, widthCm: 39, depthCm: 26, maxKg: 16,
    tripAr: "4–7 أيام", tripEn: "4–7 days",
  },
  24: {
    inches: 24, nameAr: "وسط", nameEn: "Medium",
    heightCm: 65, widthCm: 41, depthCm: 28, maxKg: 20,
    tripAr: "4–7 أيام", tripEn: "4–7 days",
  },
  26: {
    inches: 26, nameAr: "وسط", nameEn: "Medium",
    heightCm: 69, widthCm: 43, depthCm: 29, maxKg: 25,
    tripAr: "أسبوع لأسبوعين", tripEn: "1–2 weeks",
  },
  27: {
    inches: 27, nameAr: "كبيرة", nameEn: "Large",
    heightCm: 73, widthCm: 46, depthCm: 31, maxKg: 27,
    tripAr: "أسبوع لأسبوعين", tripEn: "1–2 weeks",
  },
  28: {
    inches: 28, nameAr: "كبيرة", nameEn: "Large",
    heightCm: 76, widthCm: 48, depthCm: 33, maxKg: 30,
    tripAr: "أسبوع لأسبوعين", tripEn: "1–2 weeks",
  },
  30: {
    inches: 30, nameAr: "كبيرة", nameEn: "Large",
    heightCm: 80, widthCm: 50, depthCm: 33, maxKg: 35,
    tripAr: "أكتر من أسبوعين", tripEn: "2 weeks or more",
  },
  32: {
    inches: 32, nameAr: "كبيرة جدًا", nameEn: "Extra large",
    heightCm: 85, widthCm: 55, depthCm: 34, maxKg: 38,
    tripAr: "أكتر من أسبوعين", tripEn: "2 weeks or more",
  },
};

/** Airlines refuse a single checked bag above this, whatever the case takes. */
export const AIRLINE_MAX_BAG_KG = 32;
/** The free allowance per bag on many economy fares (EgyptAir: 23 kg). */
export const COMMON_ALLOWANCE_KG = 23;
/** Height + width + depth of a checked bag before it counts as oversize. */
export const CHECKED_LINEAR_CM = 158;

export function sizeSpec(inches: number | null | undefined): SizeSpec | null {
  return inches != null && inches in SPECS ? SPECS[inches as ProductInches] : null;
}

/** "69 × 43 × 29" — add the unit in the caller's language. */
export function dimsText(s: Pick<SizeSpec, "heightCm" | "widthCm" | "depthCm">): string {
  return `${s.heightCm} × ${s.widthCm} × ${s.depthCm}`;
}

export function linearCm(s: Pick<SizeSpec, "heightCm" | "widthCm" | "depthCm">): number {
  return s.heightCm + s.widthCm + s.depthCm;
}

/** One quotable sentence, e.g. for the FAQ, llms.txt and product copy. */
export function sizeSentence(s: SizeSpec, isAr: boolean): string {
  return isAr
    ? `شنطة ${s.inches} بوصة بتشيل لحد ${s.maxKg} كيلو تقريبًا، ومقاسها حوالي ${dimsText(s)} سم بالعجل، وتكفي ${s.tripAr}.`
    : `A ${s.inches}-inch suitcase takes up to about ${s.maxKg} kg, measures around ${dimsText(s)} cm including wheels, and suits ${s.tripEn}.`;
}

/** Collections whose products are suitcases (the rest have no luggage sizes). */
export const LUGGAGE_COLLECTION_SLUGS = [
  "milano-series", "travel-sets", "two-piece-sets", "travel-bags", "calvin-klein", "lv-collection",
  "airplane-bags", "egyptian-traveller", "pp-samsonite", "fabric-luggage",
] as const;

export function isLuggageCollection(slug: string | null | undefined): boolean {
  return !!slug && (LUGGAGE_COLLECTION_SLUGS as readonly string[]).includes(slug);
}

const INCHES_IN_TEXT = new RegExp(`(?<!\\d)(${PRODUCT_INCHES.join("|")})\\s*(?:"|”|″|بوصة|inch)`, "g");

/**
 * Suitcase sizes a product comes in, ascending: the sizes sold singly
 * (variant inches) plus the sizes named in its dimensions or description
 * ("٢٢ و ٢٦ و ٣٠", `20" / 24" / 28"`), which is where sets list their pieces.
 * Empty for anything that isn't luggage, or when no size is stated.
 */
export function productLuggageSizes(p: {
  collectionSlug: string | null | undefined;
  dimensions?: string | null;
  description_ar?: string | null;
  product_variants: ReadonlyArray<{ size_inches: number | null; is_set?: boolean | null }>;
}): SizeSpec[] {
  if (!isLuggageCollection(p.collectionSlug)) return [];
  const found = new Set<number>();
  const collect = (text: string | null | undefined) => {
    const t = toLatinDigits(text ?? "");
    // `20"`, "20 بوصة", "20 inch" — or a list whose last item has the unit
    // or that follows "مقاس/المقاسات" ("المقاسات 22 و 26 و 30").
    for (const m of t.matchAll(INCHES_IN_TEXT)) found.add(Number(m[1]));
    for (const m of t.matchAll(/(?:مقاس|المقاسات|مقاسات)\s*((?:\d{2}(?!\d)\s*(?:و\s*|\/\s*|،\s*)?)+)/g)) {
      for (const n of m[1].matchAll(/\d{2}/g)) found.add(Number(n[0]));
    }
  };
  // Inches on a set aren't a suitcase size: the packing cubes, which sit in
  // the Milano collection, have a set variant marked 28.
  for (const v of p.product_variants) {
    if (v.size_inches != null && !v.is_set) found.add(v.size_inches);
  }
  // A single-size variant list (22/26/30) is complete on its own; text is
  // only needed for sets, and the description names the pieces exactly.
  if (found.size === 0) collect(p.description_ar);
  if (found.size === 0) collect(p.dimensions);
  return PRODUCT_INCHES.filter((i) => found.has(i)).map((i) => SPECS[i]);
}
