import type { Locale } from "@/lib/i18n-config";
import { getLuggagePriceRows } from "@/lib/queries/luggage-prices";
import { priceText } from "@/lib/product/price-table";

/**
 * The price guide's answer in one sentence, worked out from the same rows as
 * its table (cached per request, so no second query). Nothing in stock or a
 * failed read → nothing said.
 */
export async function LivePriceLine({ locale }: { locale: Locale }) {
  const rows = (await getLuggagePriceRows()).filter((r) => r.inStock);
  if (rows.length === 0) return null;
  const min = Math.min(...rows.map((r) => r.min));
  const max = Math.max(...rows.map((r) => r.max));
  return (
    <p className="mt-2 text-[15px] font-semibold leading-7 text-[var(--color-text)]">
      {locale === "ar"
        ? `شنط السفر في M.M Bags دلوقتي من ${priceText(min, true)} لـ ${priceText(max, true)}، حسب المقاس وعدد القطع.`
        : `M.M Bags suitcases currently cost ${priceText(min, false)} to ${priceText(max, false)}, depending on size and number of pieces.`}
    </p>
  );
}
