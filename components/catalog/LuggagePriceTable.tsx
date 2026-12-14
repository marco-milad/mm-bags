import Link from "next/link";
import type { Locale } from "@/lib/i18n-config";
import { piecesLabel, type LuggageFacts } from "@/lib/product/luggage";
import { priceText } from "@/lib/product/price-table";
import { getLuggagePriceRows } from "@/lib/queries/luggage-prices";
import { cn } from "@/lib/utils";

/** "3 قطع، 5 قطع، شنطة لوحدها" */
function optionsText(facts: LuggageFacts, isAr: boolean): string {
  const parts = facts.setPieces.map((n) => piecesLabel(n, isAr));
  if (facts.kind !== "set") parts.push(isAr ? "شنطة لوحدها" : "single case");
  return parts.join(isAr ? "، " : ", ");
}

/**
 * Live price list of the store's luggage: model, sizes, what it's sold as,
 * price range and availability. Used under the luggage collections' grid and
 * on the price guide. Without `collectionSlug` it covers all active luggage.
 * Renders nothing when there is nothing to list; the heading is the page's.
 *
 * On phones each model is a small two-line block (no sideways scrolling);
 * from md up it is a plain table. Explicit roles keep it a table for screen
 * readers when the display changes.
 */
export async function LuggagePriceTable({
  locale,
  collectionSlug,
}: {
  locale: Locale;
  collectionSlug?: string;
}) {
  const rows = await getLuggagePriceRows(collectionSlug);
  if (rows.length === 0) return null;
  const isAr = locale === "ar";

  const head = isAr
    ? ["الموديل", "المقاسات", "بيتباع", "السعر", "متاح؟"]
    : ["Model", "Sizes", "Sold as", "Price", "Availability"];
  const cell = "md:table-cell md:px-4 md:py-3 md:align-top";

  return (
    <div className="space-y-2">
      <div className="overflow-hidden rounded-xl border border-[var(--color-border)]">
        <table role="table" className="block w-full border-collapse text-sm md:table">
          <caption className="sr-only">
            {isAr ? "أسعار ومقاسات شنط السفر في M.M Bags" : "M.M Bags luggage prices and sizes"}
          </caption>
          <thead
            role="rowgroup"
            className="sr-only bg-[var(--color-surface)] md:not-sr-only md:table-header-group"
          >
            <tr role="row">
              {head.map((h) => (
                <th
                  key={h}
                  role="columnheader"
                  scope="col"
                  className="px-4 py-3 text-start font-semibold text-[var(--color-text)]"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup" className="block md:table-row-group">
            {rows.map((r) => (
              <tr
                key={r.slug}
                role="row"
                className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 border-t border-[var(--color-border)] px-3 py-3 first:border-t-0 md:table-row md:px-0 md:first:border-t"
              >
                <th
                  role="rowheader"
                  scope="row"
                  className={cn("min-w-0 text-start font-medium text-[var(--color-text)]", cell)}
                >
                  <Link
                    href={`/${locale}/products/${r.slug}`}
                    prefetch={false}
                    className="underline decoration-[var(--color-border)] underline-offset-4 hover:decoration-[var(--color-accent)]"
                  >
                    {isAr ? r.name_ar : r.name_en}
                  </Link>
                </th>
                <td
                  role="cell"
                  className={cn("order-2 min-w-0 text-[var(--color-text-secondary)]", cell)}
                >
                  {r.facts.sizes.length > 0
                    ? `${r.facts.sizes.map((s) => s.inches).join("/")} ${isAr ? "بوصة" : "inch"}`
                    : "—"}
                </td>
                <td
                  role="cell"
                  className={cn("order-4 col-span-2 text-[var(--color-text-secondary)]", cell)}
                >
                  {optionsText(r.facts, isAr)}
                </td>
                <td
                  role="cell"
                  className={cn("order-1 whitespace-nowrap text-end font-medium text-[var(--color-text)] md:text-start", cell)}
                >
                  {r.min === r.max
                    ? priceText(r.min, isAr)
                    : isAr
                      ? `من ${r.min.toLocaleString("en-US")} لـ ${priceText(r.max, true)}`
                      : `${priceText(r.min, false)} to ${r.max.toLocaleString("en-US")}`}
                </td>
                <td
                  role="cell"
                  className={cn(
                    "order-3 text-end md:text-start",
                    r.inStock ? "text-[var(--color-success)]" : "text-[var(--color-text-secondary)]",
                    cell,
                  )}
                >
                  {r.inStock ? (isAr ? "متوفر" : "In stock") : isAr ? "خلصان" : "Sold out"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs leading-6 text-[var(--color-text-secondary)]">
        {isAr
          ? "السعر بيختلف حسب المقاس أو الطقم واللون؛ التفاصيل في صفحة كل موديل."
          : "Prices vary by size or set and by colour; the details are on each model's page."}
      </p>
    </div>
  );
}
