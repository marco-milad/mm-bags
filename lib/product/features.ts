import type { Locale } from "@/lib/i18n-config";
import type { Product } from "@/lib/supabase/types";

/**
 * The three things every suitcase we sell has (owner, 2026-12-17): a
 * combination lock, an expansion zipper and double 360° wheels.
 *
 * The admin stores `lock_type` / `wheel_type` as free English text, which
 * Arabic pages used to print as it was ("Combination Lock"). Known values get
 * a name in both languages; anything else is shown as the admin typed it.
 */
export function lockName(lock: string, locale: Locale): string {
  const ar = locale === "ar";
  if (/tsa/i.test(lock)) return ar ? "قفل رقمي TSA" : "TSA combination lock";
  if (/combination|digital|رقمي|أرقام/i.test(lock)) return ar ? "قفل رقمي" : "Combination lock";
  return lock;
}

export function wheelName(wheels: string, locale: Locale): string {
  const ar = locale === "ar";
  if (!/360|٣٦٠/.test(wheels)) return wheels;
  if (/double|dual|مزدوج/i.test(wheels)) return ar ? "عجلات مزدوجة ٣٦٠ درجة" : "Double 360° wheels";
  return ar ? "عجلات ٣٦٠ درجة" : "360° wheels";
}

export type Highlight = { key: "lock" | "expandable" | "wheels"; label: string };

/** What the product page shows next to the material, suitcases only: a bag
 *  without 360° wheels gets nothing, and only what the product row states. */
export function luggageHighlights(
  p: Pick<Product, "lock_type" | "wheel_type" | "is_expandable">,
  locale: Locale,
): Highlight[] {
  if (!p.wheel_type || !/360|٣٦٠/.test(p.wheel_type)) return [];
  return [
    ...(p.lock_type && lockName(p.lock_type, locale) !== p.lock_type
      ? [{ key: "lock" as const, label: lockName(p.lock_type, locale) }]
      : []),
    ...(p.is_expandable
      ? [{ key: "expandable" as const, label: locale === "ar" ? "سوستة توسيع" : "Expansion zipper" }]
      : []),
    { key: "wheels" as const, label: wheelName(p.wheel_type, locale) },
  ];
}
