import { LUGGAGE_INCHES, sizeSpec, type LuggageInches, type SizeSpec } from "@/lib/product/size-specs";
import { fmtDims } from "./cabin-fit";
import type { Bi } from "./types";

/**
 * Table cells and sentences built from the one size table
 * (lib/product/size-specs.ts), so no guide or FAQ answer retypes a number.
 */
export const spec = (inches: LuggageInches): SizeSpec => sizeSpec(inches)!;
export const SIZES: ReadonlyArray<SizeSpec> = LUGGAGE_INCHES.map(spec);

const dims = (s: SizeSpec) => fmtDims([s.heightCm, s.widthCm, s.depthCm]);

export const inchCell = (s: SizeSpec): Bi => ({ ar: `${s.inches} بوصة`, en: `${s.inches}"` });
export const cmCell = (s: SizeSpec): Bi => ({ ar: `${dims(s)} سم`, en: `${dims(s)} cm` });
export const kgCell = (s: SizeSpec): Bi => ({ ar: `لحد ${s.maxKg} كيلو`, en: `Up to ${s.maxKg} kg` });
export const tripCell = (s: SizeSpec): Bi => ({ ar: s.tripAr, en: s.tripEn });

/** "شنطة 20 بوصة بتشيل لحد 10 كيلو، و22 لحد 12…" — every size in one sentence. */
export const ALL_KG: Bi = {
  ar: `${SIZES.map((s, i) =>
    i === 0 ? `شنطة ${s.inches} بوصة بتشيل لحد ${s.maxKg} كيلو` : `و${s.inches} لحد ${s.maxKg}`,
  ).join("، ")} كيلو`,
  en: SIZES.map((s, i) =>
    i === 0
      ? `a ${s.inches}-inch suitcase takes up to ${s.maxKg} kg`
      : `${i === SIZES.length - 1 ? "and " : ""}a ${s.inches}-inch ${s.maxKg} kg`,
  ).join(", "),
};

/** "20 بوصة 55 × 38 × 22 سم، 22 بوصة…" */
export const ALL_CM: Bi = {
  ar: SIZES.map((s) => `${s.inches} بوصة ${dims(s)} سم`).join("، "),
  en: SIZES.map((s) => `${s.inches}-inch ${dims(s)} cm`).join(", "),
};

/** "1–4 أيام شنطة 20 بوصة، 3–4 أيام 22 بوصة…"; sizes for the same trip share an entry. */
const byTrip = [...new Set(SIZES.map((s) => s.tripEn))].map((trip) => {
  const sizes = SIZES.filter((s) => s.tripEn === trip);
  return { ar: sizes[0].tripAr, en: trip, inches: sizes.map((s) => s.inches) };
});
export const ALL_TRIPS: Bi = {
  ar: byTrip.map((t) => `${t.ar} شنطة ${t.inches.join(" أو ")} بوصة`).join("، "),
  en: byTrip.map((t) => `${t.en}, ${t.inches.join(" or ")} inch`).join("; "),
};
