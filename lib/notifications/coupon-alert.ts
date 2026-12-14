/**
 * The "new coupon request" message Marco gets on his phone. Pure — tested in
 * __tests__/coupon-alert.test.ts; sending lives in owner-alert.ts.
 *
 * Like the order alert it goes through email / Telegram, so it carries the
 * last 4 digits only; the full number is on the request page, one tap away.
 */
import { COUPON_REPLY_HOURS, FIRST_ORDER_PERCENT_OFF } from "@/lib/coupons/code";

export function couponAlert(
  r: { id: string; phone: string; productName: string | null },
  siteUrl: string,
): { subject: string; text: string } {
  const last4 = r.phone.slice(-4);
  return {
    subject: `طلب كود خصم جديد — رقم آخره ${last4}`,
    text: [
      `🎟️ طلب كود خصم ${FIRST_ORDER_PERCENT_OFF}% على أول طلب`,
      `رقم الموبايل آخره: ${last4}`,
      `طلبه من: ${r.productName ? `صفحة ${r.productName}` : "الصفحة الرئيسية"}`,
      "",
      `العميل مستني ردك على واتساب خلال ${COUPON_REPLY_HOURS} ساعة.`,
      "",
      `افتح الطلب: ${siteUrl.replace(/\/+$/, "")}/admin/coupons/${r.id}`,
    ].join("\n"),
  };
}
