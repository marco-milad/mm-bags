import Link from "next/link";
import type { Locale } from "@/lib/i18n-config";
import type { ProductWithVariants } from "@/lib/catalog-shared";
import type { LuggageFacts } from "@/lib/product/luggage";
import {
  colorsText,
  optionName,
  priceRows,
  priceSentence,
  priceText,
  type PriceRow,
} from "@/lib/product/price-table";
import {
  AIRLINE_MAX_BAG_KG,
  CHECKED_LINEAR_CM,
  COMMON_ALLOWANCE_KG,
  dimsText,
  linearCm,
} from "@/lib/product/size-specs";
import { cn } from "@/lib/utils";

/**
 * Sizes, weights and every price of the product as plain text under the buy
 * box. The picker shows one combination at a time; shoppers comparing sizes,
 * and the assistants that send them here, need all of it without tapping.
 * Server component: the tables are in the HTML.
 */
export function ProductSizesPrices({
  product,
  luggage,
  name,
  locale,
}: {
  product: ProductWithVariants;
  luggage: LuggageFacts | null;
  name: string;
  locale: Locale;
}) {
  const showSizes = !!luggage && luggage.sizes.length > 0;
  const rows =
    product.product_variants.length >= 2 ? priceRows(product, product.product_variants) : [];
  if (!showSizes && rows.length === 0) return null;

  return (
    <div
      className={cn(
        "mt-12 grid gap-10 [&>*]:min-w-0",
        showSizes && rows.length > 1 && "lg:grid-cols-2 lg:items-start lg:gap-12",
      )}
    >
      {showSizes && <SizesTable luggage={luggage} name={name} locale={locale} />}
      {rows.length > 0 && <PricesTable rows={rows} name={name} locale={locale} />}
    </div>
  );
}

const TH = "px-2.5 py-2.5 text-start align-bottom text-xs font-semibold text-[var(--color-text)] sm:px-3 sm:text-sm";
const TD = "px-2.5 py-2.5 align-top text-[var(--color-text-secondary)] sm:px-3";
const ROW_HEAD = "px-2.5 py-2.5 text-start align-top font-medium text-[var(--color-text)] sm:px-3";

/** Fits a 360px phone as is; a very long label scrolls inside the frame
 *  rather than being cut off or widening the page. */
function TableFrame({ caption, children }: { caption: string; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--color-border)]">
      <table className="w-full border-collapse text-[13px] leading-6 sm:text-sm">
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  );
}

/** What the listed sizes are: the set's pieces, cases sold singly, or both. */
function sizesIntro(luggage: LuggageFacts, isAr: boolean): string | null {
  const { kind, sizes, setPieces, extras } = luggage;
  if (sizes.length < 2) return null;
  const bigger = setPieces.find((n) => n > sizes.length);
  const lines: string[] = [];
  if (kind === "single") {
    lines.push(isAr ? "كل مقاس بيتباع لوحده." : "Each size is sold on its own.");
  } else if (kind === "mixed") {
    lines.push(
      isAr
        ? "تقدر تاخد أي مقاس لوحده، وهي نفسها شنط السفر اللي في الطقم."
        : "Buy any size on its own; they are also the suitcases in the set.",
    );
  } else if (bigger) {
    lines.push(isAr ? "دي شنط السفر اللي في الطقم." : "These are the suitcases in the set.");
  } else {
    lines.push(isAr ? "دي القطع اللي في الطقم." : "These are the pieces in the set.");
  }
  if (bigger && extras && bigger === sizes.length + extras.count) {
    lines.push(
      isAr
        ? `طقم ${bigger} قطع فيه كمان ${extras.ar}.`
        : `The ${bigger}-piece set also has ${extras.en}.`,
    );
  }
  return lines.join(" ");
}

function SizesTable({
  luggage,
  name,
  locale,
}: {
  luggage: LuggageFacts;
  name: string;
  locale: Locale;
}) {
  const isAr = locale === "ar";
  const intro = sizesIntro(luggage, isAr);
  const oversize = luggage.sizes.filter((s) => linearCm(s) > CHECKED_LINEAR_CM);

  return (
    <section>
      <h2 className="font-display text-2xl md:text-3xl">
        {isAr ? "المقاسات والوزن" : "Sizes and weight"}
      </h2>
      {intro && <p className="mt-2 text-sm text-[var(--color-text-secondary)]">{intro}</p>}
      <div className="mt-4 space-y-3">
        <TableFrame caption={isAr ? `مقاسات ووزن ${name}` : `${name}: sizes and weight`}>
          <thead className="bg-[var(--color-surface)]">
            <tr>
              <th scope="col" className={TH}>{isAr ? "المقاس" : "Size"}</th>
              <th scope="col" className={TH}>
                {isAr ? "ارتفاع × عرض × عمق (سم)" : "H × W × D (cm)"}
              </th>
              <th scope="col" className={TH}>{isAr ? "بتشيل لحد كام كيلو" : "Packs up to"}</th>
              <th scope="col" className={TH}>{isAr ? "تكفي" : "Good for"}</th>
            </tr>
          </thead>
          <tbody>
            {luggage.sizes.map((s) => (
              <tr key={s.inches} className="border-t border-[var(--color-border)]">
                <th scope="row" className={ROW_HEAD}>
                  <span className="whitespace-nowrap">
                    {isAr ? `${s.inches} بوصة` : `${s.inches}-inch`}
                  </span>{" "}
                  <span className="block font-normal text-[var(--color-text-secondary)]">
                    {isAr ? s.nameAr : s.nameEn}
                  </span>
                </th>
                <td className={cn(TD, "whitespace-nowrap")}>{dimsText(s)}</td>
                <td className={cn(TD, "whitespace-nowrap font-medium text-[var(--color-text)]")}>
                  {isAr ? `${s.maxKg} كيلو` : `${s.maxKg} kg`}
                </td>
                <td className={TD}>{isAr ? s.tripAr : s.tripEn}</td>
              </tr>
            ))}
          </tbody>
        </TableFrame>
        <div className="space-y-1.5 text-xs leading-6 text-[var(--color-text-secondary)]">
          <p>
            {isAr
              ? `الأرقام تقريبية (±2 سم حسب الموديل) وشاملة العجل. شركات الطيران بتقبل ${AIRLINE_MAX_BAG_KG} كيلو بحد أقصى للشنطة الواحدة، وتذاكر كتير بتسمح بـ ${COMMON_ALLOWANCE_KG} كيلو بس.`
              : `Figures are approximate (±2 cm by model) and include the wheels. Airlines accept at most ${AIRLINE_MAX_BAG_KG} kg per bag, and many tickets allow only ${COMMON_ALLOWANCE_KG} kg.`}
          </p>
          {oversize.map((s) => (
            <p key={s.inches}>
              {isAr
                ? `شنطة ${s.inches} بوصة مجموع أبعادها حوالي ${linearCm(s)} سم، يعني أكبر من حد الـ ${CHECKED_LINEAR_CM} سم المعتاد عند شركات الطيران، فراجع شركتك قبل السفر.`
                : `The ${s.inches}-inch adds up to about ${linearCm(s)} cm (height + width + depth), over the usual ${CHECKED_LINEAR_CM} cm airline limit, so check with your airline first.`}
            </p>
          ))}
          <p>
            <Link
              href={`/${locale}/guides/suitcase-weight-by-size`}
              className="text-[var(--color-accent-dark)] underline-offset-4 hover:underline"
            >
              {isAr ? "كل مقاس بيشيل كام كيلو؟ الدليل الكامل" : "How much each suitcase size holds: the full guide"}
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}

function PricesTable({ rows, name, locale }: { rows: PriceRow[]; name: string; locale: Locale }) {
  const isAr = locale === "ar";
  const hasOptions = rows.some((r) => r.option);
  const hasColors = rows.some((r) => r.colors.length > 0);
  const hasInches = rows.some((r) => r.option && r.option.inches !== null);
  const hasNamed = rows.some((r) => r.option && r.option.inches === null);

  return (
    <section>
      <h2 className="font-display text-2xl md:text-3xl">{isAr ? "الأسعار" : "Prices"}</h2>
      {rows.length === 1 ? (
        <p className="mt-3 text-sm leading-7 text-[var(--color-text)]">{priceSentence(rows[0], isAr)}</p>
      ) : (
        <div className="mt-4">
          <TableFrame caption={isAr ? `أسعار ${name}` : `${name}: prices`}>
            <thead className="bg-[var(--color-surface)]">
              <tr>
                {hasOptions && (
                  <th scope="col" className={TH}>
                    {/* Same wording as the picker in the buy box. */}
                    {hasInches && hasNamed
                      ? isAr ? "المقاس أو الطقم" : "Size or set"
                      : hasInches
                        ? isAr ? "المقاس" : "Size"
                        : isAr ? "الاختيار" : "Option"}
                  </th>
                )}
                <th scope="col" className={TH}>{isAr ? "السعر" : "Price"}</th>
                {hasColors && <th scope="col" className={TH}>{isAr ? "الألوان" : "Colours"}</th>}
                <th scope="col" className={TH}>{isAr ? "متاح؟" : "Stock"}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} className="border-t border-[var(--color-border)]">
                  {hasOptions && (
                    <th scope="row" className={cn(ROW_HEAD, "whitespace-nowrap")}>
                      {optionName(r.option, isAr)}
                    </th>
                  )}
                  <td className={cn(TD, "whitespace-nowrap font-medium text-[var(--color-text)]")}>
                    {priceText(r.price, isAr)}
                  </td>
                  {hasColors && <td className={TD}>{colorsText(r, isAr)}</td>}
                  <td className={cn(TD, "whitespace-nowrap", r.inStock && "text-[var(--color-success)]")}>
                    {r.inStock ? (isAr ? "متوفر" : "In stock") : isAr ? "خلصان" : "Sold out"}
                  </td>
                </tr>
              ))}
            </tbody>
          </TableFrame>
        </div>
      )}
    </section>
  );
}
