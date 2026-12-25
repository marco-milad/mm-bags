/**
 * Title and meta description of a product page, built from the catalogue
 * row: what it is, its sizes, what it holds and what it costs — the words
 * people search with. Pure; tested in __tests__/product-meta.test.ts.
 *
 * Only facts the page shows. No "best", no "cheapest", and nothing about the
 * CK / LV collections beyond the product's own name (they are "inspired").
 */
import type { Product, ProductVariant } from "@/lib/supabase/types";
import { pickLocalized } from "@/lib/i18n/pick";
import { toLatinDigits } from "@/lib/product/digits";
import { pieceCount, type LuggageFacts } from "@/lib/product/luggage";
import { priceRange, priceText } from "@/lib/product/price-table";
import { bucketForMaterial } from "@/lib/material-buckets";
import { SITE_NAME } from "./site";

export type ProductMetaInput = Pick<
  Product,
  "name_ar" | "name_en" | "description_ar" | "description_en" | "base_price" | "sale_price"
> & {
  product_variants: ReadonlyArray<Pick<ProductVariant, "price_override" | "stock_qty">>;
  luggage: LuggageFacts | null;
  /** Raw material ("PP Silicone", "ABS"); puts "سيليكون" / "فايبر" in the Arabic title. */
  material_type?: string | null;
};

/** The root layout appends " · M.M Bags" to every title. */
const SUFFIX_LENGTH = ` · ${SITE_NAME}`.length;
/** Whole title including the suffix: about 60, with a little give so the
 *  sizes aren't dropped over a character or two. */
export const TITLE_MAX = 66;
export const DESCRIPTION_MAX = 155;

/** Cut at a word boundary, with no dangling punctuation. */
export function clipWords(text: string, max: number): string {
  const s = text.replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const at = cut.lastIndexOf(" "); // dropping this space makes room for "…"
  return `${cut.slice(0, at > 0 ? at : max - 1).replace(/[\s.,،:;؛·—–+-]+$/, "")}…`;
}

/** "من 3,149 ج.م", or the plain price when every option costs the same. */
function priceFrom(p: ProductMetaInput, isAr: boolean): string {
  const { min, max } = priceRange(p);
  const price = priceText(min, isAr);
  if (min === max) return isAr ? `بـ ${price}` : price;
  return isAr ? `من ${price}` : `from ${price}`;
}

/**
 * What Egyptian shoppers call the shell: PP is "سيليكون", ABS is "فايبر"
 * (keyword research 2026-12-23). Null for anything else, or when the name
 * already says the material.
 */
function materialWord(p: ProductMetaInput): string | null {
  if (!p.material_type) return null;
  if (/سيليكون|فايبر|\bPP\b|\bABS\b/i.test(p.name_ar)) return null;
  const bucket = bucketForMaterial(p.material_type).id;
  return bucket === "pp-silicone" ? "سيليكون" : bucket === "abs" ? "فايبر" : null;
}

/**
 * The name with its product type in it: "ميلانو كلاسيك" → "طقم شنط سفر
 * ميلانو كلاسيك". Names that already say it are kept ("شنطة سفر روز"), only
 * turning "طقم سفر" into the phrase people type, "طقم شنط سفر". With
 * `material`, the Arabic gets the material after it: "شنطة سفر سيليكون روز".
 */
function typedName(
  p: ProductMetaInput,
  luggage: LuggageFacts,
  isAr: boolean,
  pieces: string,
  material = false,
): string {
  const name = toLatinDigits(pickLocalized(p.name_ar, p.name_en, isAr)).trim();
  if (isAr) {
    let typed: string;
    if (name.includes("شنط")) typed = name;
    else if (name.includes("طقم سفر")) typed = name.replace("طقم سفر", "طقم شنط سفر");
    else typed = [luggage.kind === "set" ? "طقم شنط سفر" : "شنط سفر", pieces, name].filter(Boolean).join(" ");
    const word = material ? materialWord(p) : null;
    return word ? typed.replace(/(شنطة|شنط) سفر/, `$& ${word}`) : typed;
  }
  if (/luggage|suitcase|travel bag/i.test(name)) return name;
  if (/travel set/i.test(name)) return name.replace(/travel set/i, "Luggage Set");
  const type = luggage.kind === "set" ? "Luggage Set" : "Luggage";
  return [name, pieces, type].filter(Boolean).join(" ");
}

/** "3 قطع" for a model sold only as that set, unless its name says it. */
function piecesPhrase(p: ProductMetaInput, luggage: LuggageFacts, isAr: boolean): string {
  if (luggage.kind !== "set" || luggage.setPieces.length !== 1) return "";
  const name = isAr ? p.name_ar : p.name_en;
  if (pieceCount(name) !== null) return "";
  const n = luggage.setPieces[0];
  if (!isAr) return `${n}-Piece`;
  return n === 2 ? "قطعتين" : `${n} قطع`;
}

/** True when the name already lists every size ("— 28 و 20 بوصة"). */
function nameHasSizes(p: ProductMetaInput, luggage: LuggageFacts, isAr: boolean): boolean {
  const name = toLatinDigits(isAr ? p.name_ar : p.name_en);
  return luggage.sizes.every((s) => new RegExp(`(?<!\\d)${s.inches}(?!\\d)`).test(name));
}

/** The <title>, without the brand suffix the layout adds. */
export function productTitle(p: ProductMetaInput, isAr: boolean): string {
  const price = priceFrom(p, isAr);
  const plain = toLatinDigits(pickLocalized(p.name_ar, p.name_en, isAr)).trim();
  const comma = isAr ? "، " : ", ";
  const build = (name: string, sizes: string | null) => {
    // One dash per title: names like "كالفن كلاين — طقم سفر" have theirs.
    const [first, ...rest] = [sizes, price].filter(Boolean) as string[];
    return [`${name}${name.includes("—") ? comma : " — "}${first}`, ...rest].join(comma);
  };
  const l = p.luggage;
  if (!l) return build(plain, null);

  const pieces = piecesPhrase(p, l, isAr);
  const withPieces = typedName(p, l, isAr, pieces, true);
  const bare = typedName(p, l, isAr, "", true);
  const fits = (t: string) => t.length + SUFFIX_LENGTH <= TITLE_MAX;
  if (l.sizes.length === 0 || nameHasSizes(p, l, isAr)) {
    // No sizes to add: the material, unless it pushes the title over.
    const t = build(withPieces, null);
    return fits(t) ? t : build(typedName(p, l, isAr, pieces), null);
  }

  const list = l.sizes.map((s) => s.inches).join("/");
  const unit = isAr ? `${list} بوصة` : `${list}-inch`;
  // Fullest version that fits. The sizes matter more than the material, and
  // the material more than the piece count.
  const noMaterial = typedName(p, l, isAr, "");
  const tries = [
    build(withPieces, unit),
    build(withPieces, list),
    build(bare, unit),
    build(bare, list),
    build(noMaterial, unit),
    build(noMaterial, list),
  ];
  const noSizes = build(withPieces, null);
  return tries.find(fits) ?? (fits(noSizes) ? noSizes : build(typedName(p, l, isAr, pieces), null));
}

/** Meta description, at most DESCRIPTION_MAX characters. */
export function productDescription(p: ProductMetaInput, isAr: boolean): string {
  const l = p.luggage;
  const price = priceFrom(p, isAr);
  const Price = isAr ? price : `${price.charAt(0).toUpperCase()}${price.slice(1)}`;
  const terms = isAr
    ? `${price}، الدفع عند الاستلام أو InstaPay، وإرجاع خلال 14 يوم.`
    : `${Price}, cash on delivery or InstaPay, 14-day returns.`;
  /** Last resort before cutting mid-sentence: the returns line goes. */
  const shortTerms = isAr ? `${price}، الدفع عند الاستلام أو InstaPay.` : `${Price}, cash on delivery or InstaPay.`;

  if (!l || l.sizes.length === 0) {
    // No sizes to quote: the product's own copy, then the buying facts.
    const own = pickLocalized(p.description_ar, p.description_en, isAr).trim();
    const name = toLatinDigits(pickLocalized(p.name_ar, p.name_en, isAr)).trim();
    const room = DESCRIPTION_MAX - terms.length - 1;
    const lead = clipWords(own || `${name}.`, room);
    return `${/[.!؟?…]$/.test(lead) ? lead : `${lead}.`} ${terms}`;
  }

  const inches = l.sizes.map((s) => s.inches);
  const maxKg = l.sizes[l.sizes.length - 1].maxKg;
  const several = inches.length > 1;
  const inName = nameHasSizes(p, l, isAr);
  const spelled = isAr
    ? `${several ? "مقاسات" : "مقاس"} ${inches.join(" و")} بوصة، `
    : `${several ? `${inches.slice(0, -1).join(", ")} and ` : ""}${inches[inches.length - 1]} inch, `;
  const compact = `${inches.join("/")} ${isAr ? "بوصة، " : "inch, "}`;
  const holds = isAr
    ? `${!several ? "بتشيل" : inName ? "الكبيرة بتشيل" : "أكبرها بيشيل"} لحد ${maxKg} كيلو تقريبًا.`
    : `${several ? "the largest packs" : "packs"} up to about ${maxKg} kg.`;

  const build = (name: string, sizes: string, t = terms) => `${name}: ${inName ? "" : sizes}${holds} ${t}`;
  const delivery = isAr ? " توصيل لكل مصر." : " Delivery across Egypt.";
  const typed = typedName(p, l, isAr, "", true);
  const plainTyped = typedName(p, l, isAr, "");
  // Fullest version that fits, the material before the delivery line; the
  // cut is only for very long names.
  const tries = [
    build(typed, spelled) + delivery,
    build(typed, spelled),
    build(typed, compact),
    build(plainTyped, spelled),
    build(plainTyped, compact),
    build(plainTyped, compact, shortTerms),
  ];
  return (
    tries.find((d) => d.length <= DESCRIPTION_MAX) ?? clipWords(build(plainTyped, compact), DESCRIPTION_MAX)
  );
}
