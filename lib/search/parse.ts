import { normalizeSearchTerm } from "@/lib/analytics/text";
import { toIlikeSafe } from "@/lib/search/expand";

/**
 * Reads what a shopper typed as "which product" plus "which size".
 *
 * The search used to match the whole phrase against the product text, so
 * the queries people actually type ("ميلانو 308 26 بوصه", "30 inche",
 * "شنطه سفر ميلانو 308") found nothing: the size and the filler words are not
 * in the product text. Search analytics showed these as the zero-result
 * queries (2026-12-28).
 *
 * Pure: no runtime dependencies beyond the normalizer, so it is unit-tested.
 */

export type ParsedSearch = {
  /** The normalized query with the size and its unit removed ("" if nothing is left). */
  text: string;
  /** Words that must each appear in the product text (filler words dropped). */
  tokens: string[];
  /** Every word of the query, filler included: ranks the results (relevanceScore). */
  words: string[];
  /** Suitcase size in inches the query asked for, or null. */
  sizeInches: number | null;
};

/** Sizes the store could plausibly sell (cabin 16" up to large 34"). */
export const SIZE_MIN = 16;
export const SIZE_MAX = 34;

/** Unit words after (or before) a size number. Matched on the normalized query (ة→ه, أ→ا). */
const UNIT = String.raw`(?:بوصه|بوصات|بوص|انش|انشات|انشه|inches|inche|inch|in|"|”|″|''|')`;
/** Words before a size number: "مقاس 26", "size 26". */
const SIZE_WORD = String.raw`(?:مقاس|المقاس|size)`;

/**
 * Words that say "luggage" or "a piece" but name no product: dropped from the
 * word-by-word match, so "شنطه سفر ميلانو 308" still finds ميلانو 308 whose
 * text has no "شنطه سفر". They stay in the whole-phrase match.
 */
const FILLER = new Set([
  "شنط", "شنطه", "الشنطه", "شنطتين", "شناط", "حقيبه", "حقائب",
  "سفر", "للسفر", "ترولي", "تروللي", "ترولى",
  "طقم", "اطقم", "طقمين", "قطع", "قطعه", "قطعتين",
  "luggage", "suitcase", "suitcases", "bag", "bags", "travel", "trolley",
  "set", "sets", "piece", "pieces", "pcs", "pc",
  "من", "في", "و", "ال", "for", "the", "a", "of", "with",
]);

const isSize = (n: number) => Number.isInteger(n) && n >= SIZE_MIN && n <= SIZE_MAX;

export function parseSearchQuery(query: string): ParsedSearch {
  let q = normalizeSearchTerm(query);
  let sizeInches: number | null = null;

  const take = (re: RegExp) => {
    if (sizeInches !== null) return;
    q = q.replace(re, (match, num: string) => {
      const n = Number(num);
      if (sizeInches !== null || !isSize(n)) return match;
      sizeInches = n;
      return " ";
    });
  };
  // "26 بوصه", "26بوصه", "30 inche", '26"'
  take(new RegExp(String.raw`(?<![\d.])(\d{2})\s*${UNIT}(?![a-z؀-ۿ])`, "g"));
  // "مقاس 26", "size 26"
  take(new RegExp(String.raw`${SIZE_WORD}\s*(\d{2})(?!\d)`, "g"));
  // A bare two-digit number in the size range: "ميلانو 308 26", "32".
  // Model numbers are three digits (189, 302, 308, 001), so they never match.
  take(/(?<![\d.\-])(\d{2})(?![\d.\-])/g);

  // A unit word left on its own ("بوصه" with no number) says nothing.
  q = q.replace(new RegExp(String.raw`(?<![a-z؀-ۿ])${UNIT}(?![a-z؀-ۿ])`, "g"), " ");
  q = q.replace(new RegExp(String.raw`(?<![a-z؀-ۿ])${SIZE_WORD}(?![a-z؀-ۿ])`, "g"), " ");

  const text = toIlikeSafe(q.replace(/["”″]/g, " "));
  const words = [
    ...new Set(
      text
        .split(/[\s\-_/]+/)
        .map((t) => t.trim())
        // One character (or one digit, "3 قطع") matches almost everything.
        .filter((t) => t.length >= 2),
    ),
  ];
  const tokens = words.filter((t) => !FILLER.has(t));
  return { text, tokens, words, sizeInches };
}

/**
 * The extra `.or()` branch that matches word by word: every token must appear
 * somewhere in search_blob. Null when there is nothing to add over the
 * whole-phrase match (no tokens, or one token equal to the phrase).
 */
export function tokenAndClause(parsed: ParsedSearch): string | null {
  const { text, words } = parsed;
  // Only filler words ("شنط سفر", "طقم شنط سفر 3 قطع"): match them word by
  // word too. The blob carries the category ("شنط السفر") and size labels
  // ("طقم 3 قطع"), so this finds the travel range, not only products whose
  // name happens to contain the phrase.
  const tokens = (parsed.tokens.length > 0 ? parsed.tokens : words).map(stem);
  if (tokens.length === 0) return null;
  if (tokens.length === 1 && tokens[0] === text) return null;
  if (tokens.length === 1) return `search_blob.ilike.*${tokens[0]}*`;
  return `and(${tokens.map((t) => `search_blob.ilike.*${t}*`).join(",")})`;
}

/**
 * How well a product's search text fits the query: one point per query word
 * found (filler included, so "شنطه سفر بيج" puts beige luggage above a beige
 * school bag), plus one for the whole phrase. Orders search results.
 */
export function relevanceScore(parsed: ParsedSearch, blob: string | null | undefined): number {
  if (!blob) return 0;
  let score = parsed.text && blob.includes(parsed.text) ? 1 : 0;
  for (const w of parsed.words) if (blob.includes(stem(w))) score++;
  return score;
}

/**
 * An Arabic word without its final ه (ة after normalization): "شنطه" matches
 * "شنط السفر" and "شنطه" alike, "الكبيره" matches "كبير". Short words keep it.
 */
export function stem(word: string): string {
  return word.length >= 4 && word.endsWith("ه") ? word.slice(0, -1) : word;
}

/**
 * The size closest to the one asked for, among the sizes the matching
 * products come in. Ties go to the larger size (a 32" asker wants big).
 */
export function nearestSize(asked: number, available: Iterable<number>): number | null {
  let best: number | null = null;
  for (const s of available) {
    if (best === null) { best = s; continue; }
    const d = Math.abs(s - asked), bd = Math.abs(best - asked);
    if (d < bd || (d === bd && s > best)) best = s;
  }
  return best;
}
