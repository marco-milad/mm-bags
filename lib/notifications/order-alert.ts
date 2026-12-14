/**
 * The "new order" message Marco gets on his phone. Pure — tested in
 * __tests__/order-alert.test.ts; sending lives in owner-alert.ts.
 *
 * It goes through Telegram / email, so it carries what's needed to react
 * (first name, governorate, items, total) and leaves the phone number and
 * address behind the admin login, one tap away.
 */
export type OrderAlertInput = {
  id: string;
  orderNumber: string;
  customerName: string | null;
  governorate: string | null;
  paymentMethod: "cod" | "instapay" | "card";
  total: number;
  couponCode: string | null;
  items: ReadonlyArray<{
    name: string | null;
    qty: number;
    color: string | null;
    /** "طقم ٣ قطع", or inches for a single case. */
    option: string | null;
  }>;
};

const PAYMENT: Record<OrderAlertInput["paymentMethod"], string> = {
  cod: "الدفع عند الاستلام",
  instapay: "InstaPay (مستني التحويل)",
  card: "كارت",
};

export function orderAlert(o: OrderAlertInput, siteUrl: string): { subject: string; text: string } {
  const total = `${Math.round(o.total).toLocaleString("en-US")} ج.م`;
  const first = o.customerName?.trim().split(/\s+/)[0] || "عميل";
  const lines = o.items.map((i) => {
    const detail = [i.color, i.option].filter(Boolean).join("، ");
    return `• ${i.name ?? "منتج"}${detail ? ` (${detail})` : ""} × ${i.qty}`;
  });
  return {
    subject: `طلب جديد ${o.orderNumber} — ${total}`,
    text: [
      `🛒 طلب جديد ${o.orderNumber}`,
      `${first}${o.governorate ? ` — ${o.governorate}` : ""}`,
      "",
      ...lines,
      "",
      `الإجمالي: ${total}`,
      `الدفع: ${PAYMENT[o.paymentMethod]}`,
      ...(o.couponCode ? [`كود الخصم: ${o.couponCode}`] : []),
      "",
      `افتح الطلب: ${siteUrl.replace(/\/+$/, "")}/admin/orders/${o.id}`,
    ].join("\n"),
  };
}
