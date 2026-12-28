import Link from "next/link";
import type { Locale } from "@/lib/i18n-config";
import type { LuggageFacts } from "@/lib/product/luggage";
import {
  AIRLINE_MAX_BAG_KG,
  CHECKED_LINEAR_CM,
  COMMON_ALLOWANCE_KG,
  dimsText,
  linearCm,
} from "@/lib/product/size-specs";
import { cn } from "@/lib/utils";
import { SizeVisual } from "@/components/product/SizeVisual";

/**
 * Sizes and weights of a suitcase as plain text under the buy box: shoppers
 * comparing sizes, and the assistants that send them here, need all of it
 * without tapping. Server component: the table is in the HTML.
 *
 * Prices are not repeated here (owner, 2026-12-16): the buy box shows the
 * price of whatever size and colour is picked, and every price is still in
 * the Product JSON-LD offers.
 *
 * Since 2026-12-28 the sizes are drawn to scale first (SizeVisual); the table
 * stays below, folded, with every number for comparing and for crawlers.
 */
export function ProductSizes({
  luggage,
  name,
  locale,
  initialInches,
}: {
  luggage: LuggageFacts | null;
  name: string;
  locale: Locale;
  initialInches?: number | null;
}) {
  if (!luggage || luggage.sizes.length === 0) return null;
  return (
    <div className="mt-12 max-w-3xl">
      <SizesTable luggage={luggage} name={name} locale={locale} initialInches={initialInches} />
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
  initialInches,
}: {
  luggage: LuggageFacts;
  name: string;
  locale: Locale;
  initialInches?: number | null;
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
      <div className="mt-4">
        <SizeVisual sizes={luggage.sizes} locale={locale} initialInches={initialInches} />
      </div>
      <details className="group mt-4 space-y-3">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-[var(--color-primary)] [&::-webkit-details-marker]:hidden">
          <span aria-hidden className="transition group-open:rotate-90">{isAr ? "‹" : "›"}</span>
          {isAr ? "كل المقاسات في جدول" : "All sizes in a table"}
        </summary>
        <div className="space-y-3">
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
      </details>
    </section>
  );
}
