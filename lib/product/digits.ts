const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** "5,000" → "٥٬٠٠٠", for copy written in Arabic-Indic digits. */
export function toArabicDigits(text: string): string {
  return text.replace(/\d/g, (d) => AR_DIGITS[Number(d)]).replace(/,/g, "٬");
}

/** "طقم ٣ قطع" → "طقم 3 قطع". Catalogue text mixes both digit sets. */
export function toLatinDigits(text: string): string {
  return text.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
}
