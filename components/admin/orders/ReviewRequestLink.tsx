import { MessageCircle, Star } from "lucide-react";

/**
 * Delivered orders: ask the customer for a review on WhatsApp. Opens a chat
 * on the customer's number with the message ready; Marco presses Send from
 * his own WhatsApp. (Sending it automatically would need a paid WhatsApp
 * Business sender — the Twilio settings are the sandbox, which the code
 * refuses in production.)
 */
export function ReviewRequestLink({
  href,
  customerName,
  customerPhone,
  productName,
  isAr,
}: {
  /** wa.me link with the message, or null when the number isn't a mobile. */
  href: string | null;
  customerName: string | null;
  customerPhone: string | null;
  productName: string | null;
  isAr: boolean;
}) {
  const first = customerName?.trim().split(/\s+/)[0] || (isAr ? "العميل" : "the customer");
  return (
    <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-5 print:hidden">
      <p className="mb-1 flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[var(--color-text-secondary)]">
        <Star className="h-3 w-3" aria-hidden />
        {isAr ? "طلب تقييم" : "Review request"}
      </p>
      <p className="mb-3 text-xs leading-5 text-[var(--color-text-secondary)]">
        {isAr
          ? `الطلب اتسلّم. ابعت لـ ${first} رسالة يقيّم فيها ${productName ?? "المنتج"}: الزرار بيفتح واتساب على رقمه والرسالة جاهزة بلينك التقييم، وانت بتدوس إرسال.`
          : `The order was delivered. Ask ${first} to review ${productName ?? "the product"}: the button opens WhatsApp on their number with the message and review link ready; you press Send.`}
      </p>
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#25D366] px-4 text-xs font-semibold text-white transition hover:opacity-90"
        >
          <MessageCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{isAr ? "ابعت طلب التقييم على واتساب" : "Send the review request on WhatsApp"}</span>
          {/* The number the chat opens on, so it's clear whose it is. */}
          <span dir="ltr" className="font-mono font-normal opacity-90">
            {customerPhone}
          </span>
        </a>
      ) : (
        <p className="text-xs text-[var(--color-error)]">
          {isAr
            ? `رقم العميل (${customerPhone ?? "—"}) مش رقم موبايل مصري صحيح، فمش هينفع نفتح واتساب.`
            : `The customer's number (${customerPhone ?? "—"}) isn't a valid Egyptian mobile, so WhatsApp can't open.`}
        </p>
      )}
    </section>
  );
}
