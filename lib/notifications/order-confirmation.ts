/**
 * The "we've got your order" email the shopper gets right after checkout.
 * Pure — tested in __tests__/order-confirmation.test.ts; sending lives in
 * customer-email.ts.
 *
 * It carries what the shopper wants to keep (order number, items, totals,
 * what happens next) plus the private link back to the order page. The phone
 * number and street address stay out: emails get forwarded.
 *
 * The promises here are the order-confirmation page's, word for word in
 * spirit: COD → we call within 24 hours; InstaPay → transfer within the
 * business-hours window or the order is cancelled.
 */
import { confirmDeadline, CONFIRM_WITHIN_HOURS, formatDeadline } from "@/lib/orders/confirm-window";
import {
  BUSINESS_HOURS_LABEL_AR,
  BUSINESS_HOURS_LABEL_EN,
  businessHoursDurationAr,
  businessHoursDurationEn,
} from "@/lib/orders/instapay-copy";
import { orderShippingText } from "@/lib/shipping/shared";

export type OrderConfirmationInput = {
  locale: "ar" | "en";
  orderNumber: string;
  /** ISO time the order was placed (starts the 24-hour promise). */
  createdAt: string;
  customerName: string | null;
  paymentMethod: "cod" | "instapay" | "card";
  items: ReadonlyArray<{
    name: string | null;
    qty: number;
    unitPrice: number;
    color: string | null;
    /** "الشنطة الكبيرة", or the size in inches. */
    option: string | null;
  }>;
  subtotal: number;
  /** null = agreed on the confirmation call (orders since 2026-12-28); 0 = free. */
  shippingFee: number | null;
  codFee: number;
  discount: number;
  total: number;
  couponCode: string | null;
  governorate: string | null;
  city: string | null;
  /** Absolute link to the order page (private link, or /track). */
  orderUrl: string;
  /** Store WhatsApp, digits only (e.g. 201229749608). */
  whatsappDigits: string;
  /** InstaPay payment window in business hours (InstaPay orders only). */
  instapayHours: number | null;
  /** Site root, e.g. https://2mbags.com — shown in the footer. */
  siteUrl: string;
};

export type EmailContent = { subject: string; html: string; text: string };

// Customer-typed and product strings must never reach the HTML raw.
function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function money(n: number, isAr: boolean): string {
  const v = Math.round(n).toLocaleString("en-US");
  return isAr ? `${v} ج.م` : `LE ${v}`;
}

function firstName(name: string | null): string | null {
  return name?.trim().split(/\s+/)[0] || null;
}

export function orderConfirmationEmail(o: OrderConfirmationInput): EmailContent {
  const isAr = o.locale === "ar";
  const instapay = o.paymentMethod === "instapay";
  const name = firstName(o.customerName);
  const site = o.siteUrl.replace(/\/+$/, "");
  const siteHost = site.replace(/^https?:\/\//, "");
  const whatsappUrl = `https://wa.me/${o.whatsappDigits}`;
  const hours = o.instapayHours ?? 0;

  const subject = instapay
    ? isAr
      ? `طلبك اتحجز — باقي الدفع (${o.orderNumber}) | M.M Bags`
      : `Order reserved — payment pending (${o.orderNumber}) | M.M Bags`
    : isAr
      ? `استلمنا طلبك رقم ${o.orderNumber} | M.M Bags`
      : `We've got your order ${o.orderNumber} | M.M Bags`;

  const greeting = isAr
    ? name ? `أهلاً ${name}،` : "أهلاً،"
    : name ? `Hi ${name},` : "Hi,";

  const intro = instapay
    ? isAr
      ? "شكراً لطلبك من M.M Bags. المنتجات محجوزة لك لحد ما يوصلنا التحويل."
      : "Thanks for ordering from M.M Bags. Your items are reserved until your transfer arrives."
    : isAr
      ? "شكراً لطلبك من M.M Bags، طلبك وصلنا."
      : "Thanks for ordering from M.M Bags — we've got your order.";

  // Since 2026-12-28 the shipping price is agreed on the confirmation call,
  // so a fresh order's total is the products only (shippingFee null).
  const shipLater = o.shippingFee === null;
  const next = instapay
    ? isAr
      ? `حوّل ${money(o.total, true)}${shipLater ? " تمن المنتجات" : ""} عبر InstaPay خلال ${businessHoursDurationAr(hours)} (${BUSINESS_HOURS_LABEL_AR}) وابعت صورة الإيصال على واتساب، وهنبدأ التجهيز فوراً.${shipLater ? " سعر الشحن هنتفق عليه معاك لما نكلمك." : ""} لو التحويل موصلش في المدة دي الطلب بيتلغي لوحده. بيانات التحويل في صفحة الطلب.`
      : `Transfer ${money(o.total, false)}${shipLater ? " for the products" : ""} via InstaPay within ${businessHoursDurationEn(hours)} (${BUSINESS_HOURS_LABEL_EN}) and send the receipt on WhatsApp — we start preparing it right away.${shipLater ? " We'll agree the shipping price with you when we call." : ""} If the transfer doesn't arrive in that window, the order is cancelled automatically. Transfer details are on the order page.`
    : shipLater
      ? isAr
        ? `هنتواصل معاك نأكد طلبك ونتفق على سعر الشحن خلال ${CONFIRM_WITHIN_HOURS} ساعة، قبل ${formatDeadline(confirmDeadline(o.createdAt), "ar")}. وهتدفع تمن الطلب والشحن للمندوب عند الاستلام، من غير أي رسوم تحصيل.`
        : `We'll contact you to confirm your order and agree the shipping price within ${CONFIRM_WITHIN_HOURS} hours — by ${formatDeadline(confirmDeadline(o.createdAt), "en")}. You'll pay for the order and shipping to the courier on delivery, with no collection fee.`
      : isAr
        ? `هنتواصل معاك ونأكد طلبك خلال ${CONFIRM_WITHIN_HOURS} ساعة، قبل ${formatDeadline(confirmDeadline(o.createdAt), "ar")}. وهتدفع ${money(o.total, true)} للمندوب عند الاستلام.`
        : `We'll contact you to confirm your order within ${CONFIRM_WITHIN_HOURS} hours — by ${formatDeadline(confirmDeadline(o.createdAt), "en")}. You'll pay ${money(o.total, false)} to the courier on delivery.`;

  const payment =
    o.paymentMethod === "cod"
      ? isAr ? "الدفع عند الاستلام" : "Cash on delivery"
      : instapay
        ? "InstaPay"
        : isAr ? "كارت" : "Card";

  const itemLines = o.items.map((i) => {
    const detail = [i.color, i.option].filter(Boolean).join(isAr ? "، " : ", ");
    const label = `${i.name ?? (isAr ? "منتج" : "Item")}${detail ? ` (${detail})` : ""}`;
    return { label, qty: i.qty, lineTotal: i.unitPrice * i.qty };
  });

  const rows: { label: string; value: string; strong?: boolean }[] = [
    { label: isAr ? "المنتجات" : "Subtotal", value: money(o.subtotal, isAr) },
    ...(o.discount > 0
      ? [{
          label: isAr
            ? `خصم${o.couponCode ? ` (${o.couponCode})` : ""}`
            : `Discount${o.couponCode ? ` (${o.couponCode})` : ""}`,
          value: `− ${money(o.discount, isAr)}`,
        }]
      : []),
    {
      label: isAr ? "الشحن" : "Shipping",
      value: orderShippingText(o.shippingFee, isAr, (n) => money(n, isAr)),
    },
    ...(o.codFee > 0
      ? [{ label: isAr ? "رسوم الدفع عند الاستلام" : "Cash-on-delivery fee", value: money(o.codFee, isAr) }]
      : []),
    {
      label: shipLater ? (isAr ? "الإجمالي (من غير الشحن)" : "Total (before shipping)") : isAr ? "الإجمالي" : "Total",
      value: money(o.total, isAr),
      strong: true,
    },
  ];

  const place = [o.city, o.governorate].filter(Boolean).join(isAr ? "، " : ", ");
  const t = {
    orderNo: isAr ? "رقم الطلب" : "Order number",
    items: isAr ? "طلبك" : "Your order",
    payment: isAr ? "طريقة الدفع" : "Payment",
    shipTo: isAr ? "التوصيل إلى" : "Delivering to",
    next: isAr ? "الخطوة الجاية" : "What happens next",
    button: isAr ? "تفاصيل الطلب وحالته" : "Order details and status",
    help: isAr ? "عندك سؤال؟ كلمنا على واتساب" : "Questions? Message us on WhatsApp",
    why: isAr
      ? `وصلك الإيميل ده لأنك عملت طلب على ${siteHost}.`
      : `You're getting this email because you placed an order on ${siteHost}.`,
    footer: isAr ? "M.M Bags — سوهاج، مصر" : "M.M Bags — Sohag, Egypt",
  };

  // ── Plain text ──────────────────────────────────────────────────────────
  const text = [
    greeting,
    "",
    intro,
    "",
    `${t.orderNo}: ${o.orderNumber}`,
    "",
    `${t.items}:`,
    ...itemLines.map((l) => `• ${l.label} × ${l.qty} — ${money(l.lineTotal, isAr)}`),
    "",
    ...rows.map((r) => `${r.label}: ${r.value}`),
    `${t.payment}: ${payment}`,
    ...(place ? [`${t.shipTo}: ${place}`] : []),
    "",
    `${t.next}: ${next}`,
    "",
    `${t.button}: ${o.orderUrl}`,
    `${t.help}: ${whatsappUrl}`,
    "",
    t.why,
    t.footer,
  ].join("\n");

  // ── HTML (inline styles only: mail clients drop <style>) ────────────────
  const dir = isAr ? "rtl" : "ltr";
  const align = isAr ? "right" : "left";
  const opposite = isAr ? "left" : "right";
  const e = escapeHtml;
  const cell = `padding:6px 0;border-bottom:1px solid #eee;vertical-align:top`;

  const itemsHtml = itemLines
    .map(
      (l) =>
        `<tr><td style="${cell};text-align:${align}">${e(l.label)} <span style="color:#777">× ${l.qty}</span></td>` +
        `<td style="${cell};text-align:${opposite};white-space:nowrap">${e(money(l.lineTotal, isAr))}</td></tr>`,
    )
    .join("");

  const totalsHtml = rows
    .map(
      (r) =>
        `<tr><td style="padding:4px 0;text-align:${align}${r.strong ? ";font-weight:bold;font-size:16px" : ";color:#555"}">${e(r.label)}</td>` +
        `<td style="padding:4px 0;text-align:${opposite};white-space:nowrap${r.strong ? ";font-weight:bold;font-size:16px" : ""}">${e(r.value)}</td></tr>`,
    )
    .join("");

  const html = `<!doctype html>
<html dir="${dir}" lang="${o.locale}">
<body style="margin:0;padding:0;background:#f6f4f1">
<div style="max-width:560px;margin:0 auto;padding:24px 16px;font-family:Tahoma,Arial,sans-serif;color:#1a1a1a;line-height:1.7;text-align:${align}" dir="${dir}">
  <p style="margin:0 0 16px;font-size:20px;font-weight:bold;letter-spacing:1px" dir="ltr" align="center">M.M Bags</p>
  <div style="background:#ffffff;border-radius:12px;padding:24px">
    <p style="margin:0 0 8px">${e(greeting)}</p>
    <p style="margin:0 0 16px">${e(intro)}</p>
    <p style="margin:0 0 16px;background:#f6f4f1;border-radius:8px;padding:10px 12px">${e(t.orderNo)}: <strong dir="ltr">${e(o.orderNumber)}</strong></p>
    <p style="margin:0 0 4px;font-weight:bold">${e(t.items)}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 12px">${itemsHtml}</table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 16px">${totalsHtml}</table>
    <p style="margin:0 0 4px"><strong>${e(t.payment)}:</strong> ${e(payment)}</p>
    ${place ? `<p style="margin:0 0 16px"><strong>${e(t.shipTo)}:</strong> ${e(place)}</p>` : ""}
    <p style="margin:0 0 4px;font-weight:bold">${e(t.next)}</p>
    <p style="margin:0 0 20px">${e(next)}</p>
    <p style="margin:0 0 20px" align="center"><a href="${e(o.orderUrl)}" style="display:inline-block;background:#1a1a1a;color:#ffffff;text-decoration:none;border-radius:8px;padding:12px 24px;font-weight:bold">${e(t.button)}</a></p>
    <p style="margin:0" align="center"><a href="${e(whatsappUrl)}" style="color:#1a7f37">${e(t.help)}</a></p>
  </div>
  <p style="margin:16px 0 0;color:#888;font-size:12px" align="center">${e(t.why)}<br>${e(t.footer)} · <a href="${e(site)}" style="color:#888">${e(siteHost)}</a></p>
</div>
</body>
</html>`;

  return { subject, html, text };
}
