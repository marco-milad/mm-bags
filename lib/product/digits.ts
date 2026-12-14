const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** "طقم ٣ قطع" → "طقم 3 قطع". Catalogue text mixes both digit sets. */
export function toLatinDigits(text: string): string {
  return text.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
}
