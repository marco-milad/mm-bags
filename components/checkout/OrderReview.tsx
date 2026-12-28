"use client";

import type { Locale } from "@/lib/i18n-config";
import { EG_GOVERNORATES } from "@/lib/checkout/governorates";
import type { CheckoutValues } from "@/lib/checkout/schema";
import { calcTotals } from "@/lib/checkout/schema";
import { isSoldOut } from "@/lib/cart/qty";
import { pickLocalized } from "@/lib/i18n/pick";
import { formatPriceEGP } from "@/lib/utils";
import type { CartItem } from "@/store/cart";
import {
  type ShippingZone,
  deliveryPromise,
  shippingFeeNote,
  shippingToConfirmLabel,
  zoneName,
} from "@/lib/shipping/shared";

export function OrderReview({
  values,
  items,
  locale,
  percentOff = 0,
  zone,
}: {
  values: CheckoutValues;
  items: CartItem[];
  locale: Locale;
  /** Applied coupon percentage (preview; the server re-prices). */
  percentOff?: number;
  /** The chosen shipping area (preview; the server re-reads its fee). */
  zone: ShippingZone | null;
}) {
  const totals = calcTotals(items, percentOff);
  const governorate = EG_GOVERNORATES.find((g) => g.code === values.governorate);
  const governorateName = governorate
    ? locale === "ar"
      ? governorate.name_ar
      : governorate.name_en
    : values.governorate;

  return (
    <div className="flex flex-col gap-6">
      <Section title={locale === "ar" ? "ملخص الطلب" : "Order summary"}>
        <ul className="divide-y divide-[var(--color-border)]">
          {items.map((item) => {
            const name = locale === "ar" ? item.name_ar : item.name_en;
            const colorLabel =
              pickLocalized(item.color_ar, item.color_en, locale === "ar") || null;
            const soldOut = isSoldOut(item.stock);
            return (
              <li key={item.variantId} className="flex justify-between gap-3 py-2 text-sm">
                <div className="min-w-0">
                  <p className="line-clamp-1 font-medium text-[var(--color-text)]">
                    {name}
                  </p>
                  {soldOut && (
                    <p className="text-xs font-medium text-[var(--color-error)]">
                      {locale === "ar" ? "خلص من المخزون" : "Out of stock"}
                    </p>
                  )}
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    {[
                      colorLabel,
                      item.size_inches
                        ? `${item.size_inches}"`
                        : (locale === "ar"
                            ? item.size_label_ar ?? item.size_label_en
                            : item.size_label_en ?? item.size_label_ar) ?? null,
                      `× ${item.qty}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <p className="font-mono text-sm font-semibold text-[var(--color-text)]">
                  {formatPriceEGP(item.unitPrice * item.qty, locale)}
                </p>
              </li>
            );
          })}
        </ul>

        <dl className="mt-4 space-y-1.5 border-t border-[var(--color-border)] pt-4 text-sm">
          <SummaryRow
            label={locale === "ar" ? "الإجمالي الفرعي" : "Subtotal"}
            value={formatPriceEGP(totals.subtotal, locale)}
          />
          {totals.discount > 0 && (
            <SummaryRow
              label={locale === "ar" ? `خصم الكود (${percentOff}٪)` : `Code discount (${percentOff}%)`}
              value={`− ${formatPriceEGP(totals.discount, locale)}`}
            />
          )}
          <SummaryRow
            label={locale === "ar" ? "الشحن" : "Shipping"}
            value={
              totals.freeShipping
                ? locale === "ar"
                  ? "مجاناً"
                  : "Free"
                : shippingToConfirmLabel(locale === "ar")
            }
          />
          <div className="flex justify-between border-t border-[var(--color-border)] pt-2 text-base">
            <dt className="font-semibold text-[var(--color-text)]">
              {totals.freeShipping
                ? locale === "ar"
                  ? "الإجمالي"
                  : "Total"
                : locale === "ar"
                  ? "الإجمالي (من غير الشحن)"
                  : "Total (before shipping)"}
            </dt>
            <dd className="font-mono font-semibold text-[var(--color-primary)]">
              {formatPriceEGP(totals.total, locale)}
            </dd>
          </div>
        </dl>
        {!totals.freeShipping && (
          <p className="mt-2 text-xs leading-5 text-[var(--color-text-secondary)]">
            {shippingFeeNote(locale === "ar")}
          </p>
        )}
      </Section>

      <Section title={locale === "ar" ? "عنوان الشحن" : "Shipping address"}>
        <p className="text-sm font-medium text-[var(--color-text)]">{values.name}</p>
        <p className="text-sm text-[var(--color-text-secondary)]" dir="ltr">
          {values.phone}
        </p>
        {values.email && (
          <p className="text-sm text-[var(--color-text-secondary)]" dir="ltr">
            {values.email}
          </p>
        )}
        <p className="mt-1 text-sm text-[var(--color-text)]">
          {[values.street, values.building].filter(Boolean).join(" · ")}
        </p>
        <p className="text-sm text-[var(--color-text)]">
          {[values.city, zone ? zoneName(zone, locale) : null, governorateName]
            .filter(Boolean)
            .join(" — ")}
        </p>
        <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
          {deliveryPromise(values.governorate, locale === "ar")}
        </p>
        {values.notes && (
          <p className="mt-2 rounded-md bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text-secondary)]">
            {values.notes}
          </p>
        )}
      </Section>

      <Section title={locale === "ar" ? "طريقة الدفع" : "Payment method"}>
        <p className="text-sm text-[var(--color-text)]">
          {values.paymentMethod === "instapay"
            ? locale === "ar"
              ? "InstaPay / تحويل بنكي — التفاصيل بعد التأكيد"
              : "InstaPay / Bank transfer — details after confirmation"
            : locale === "ar"
              ? "الدفع عند الاستلام، من غير رسوم تحصيل"
              : "Cash on delivery, no collection fee"}
        </p>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-5">
      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
        {title}
      </h3>
      {children}
    </section>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-[var(--color-text-secondary)]">{label}</dt>
      <dd className="font-mono text-[var(--color-text)]">{value}</dd>
    </div>
  );
}
