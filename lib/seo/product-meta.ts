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
import { SITE_NAME } from "./site";

export type ProductMetaInput = Pick<
  Product,
  "name_ar" | "name_en" | "description_ar" | "description_en" | "base_price" | "sale_price"
> & {
  product_variants: ReadonlyArray<Pick<ProductVariant, "price_override" | "stock_qty">>;
  luggage: LuggageFacts | null;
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
 * The name with its product type in it: "ميلانو كلاسيك" → "طقم شنط سفر
 * ميلانو كلاسيك". Names that already say it are kept ("شنطة سفر روز"), only
 * turning "طقم سفر" into the phrase people type, "طقم شنط سفر".
 */
function typedName(p: ProductMetaInput, luggage: LuggageFacts, isAr: boolean, pieces: string): string {
  const name = toLatinDigits(pickLocalized(p.name_ar, p.name_en, isAr)).trim();
  if (isAr) {
    if (name.includes("شنط")) return name;
    if (name.includes("طقم سفر")) return name.replace("طقم سفر", "طقم شنط سفر");
    const type = luggage.kind === "set" ? "طقم شنط سفر" : "شنط سفر";
    return [type, pieces, name].filter(Boolean).join(" ");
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

  const withPieces = typedName(p, l, isAr, piecesPhrase(p, l, isAr));
  const bare = typedName(p, l, isAr, "");
  if (l.sizes.length === 0 || nameHasSizes(p, l, isAr)) return build(withPieces, null);

  const list = l.sizes.map((s) => s.inches).join("/");
  const unit = isAr ? `${list} بوصة` : `${list}-inch`;
  // Fullest version that fits; sizes matter more than the piece count.
  const tries = [build(withPieces, unit), build(withPieces, list), build(bare, unit), build(bare, list)];
  return tries.find((t) => t.length + SUFFIX_LENGTH <= TITLE_MAX) ?? build(withPieces, null);
}

/** Meta description, at most DESCRIPTION_MAX characters. */
export function productDescription(p: ProductMetaInput, isAr: boolean): string {
  const l = p.luggage;
  const price = priceFrom(p, isAr);
  const terms = isAr
    ? `${price}، الدفع عند الاستلام أو InstaPay، وإرجاع خلال 14 يوم.`
    : `${price.charAt(0).toUpperCase()}${price.slice(1)}, cash on delivery or InstaPay, 14-day returns.`;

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

  const build = (name: string, sizes: string) => `${name}: ${inName ? "" : sizes}${holds} ${terms}`;
  const delivery = isAr ? " توصيل لكل مصر." : " Delivery across Egypt.";
  const typed = typedName(p, l, isAr, "");
  // Fullest version that fits; the cut is only for very long names.
  const tries = [build(typed, spelled) + delivery, build(typed, spelled), build(typed, compact)];
  return (
    tries.find((d) => d.length <= DESCRIPTION_MAX) ?? clipWords(build(typed, compact), DESCRIPTION_MAX)
  );
}
