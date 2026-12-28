import { describe, expect, it } from "vitest";
import { orderConfirmationEmail, type OrderConfirmationInput } from "../order-confirmation";

const base: OrderConfirmationInput = {
  locale: "ar",
  orderNumber: "MM-2026-KKYSGF",
  createdAt: "2026-12-15T10:00:00.000Z",
  customerName: "ندى محمد",
  paymentMethod: "cod",
  items: [
    { name: "ميلانو كلاسيك", qty: 1, unitPrice: 3500, color: "بترولي", option: "طقم ٣ قطع" },
    { name: "شنطة ضهر", qty: 2, unitPrice: 450, color: null, option: null },
  ],
  subtotal: 4400,
  shippingFee: 90,
  codFee: 52,
  discount: 0,
  total: 4542,
  couponCode: null,
  governorate: "القاهرة",
  city: "مدينة نصر",
  orderUrl: "https://shop.test/ar/o/0123456789abcdef0123456789abcdef",
  whatsappDigits: "201229749608",
  instapayHours: null,
  siteUrl: "https://shop.test/",
};

describe("orderConfirmationEmail", () => {
  it("COD: order number, items, totals and the 24-hour promise", () => {
    const { subject, text, html } = orderConfirmationEmail(base);
    expect(subject).toBe("استلمنا طلبك رقم MM-2026-KKYSGF | M.M Bags");
    expect(text).toContain("أهلاً ندى،");
    expect(text).toContain("• ميلانو كلاسيك (بترولي، طقم ٣ قطع) × 1 — 3,500 ج.م");
    expect(text).toContain("• شنطة ضهر × 2 — 900 ج.م");
    expect(text).toContain("الشحن: 90 ج.م");
    expect(text).toContain("رسوم الدفع عند الاستلام: 52 ج.م");
    expect(text).toContain("الإجمالي: 4,542 ج.م");
    expect(text).toContain("خلال 24 ساعة");
    expect(text).toContain("https://shop.test/ar/o/0123456789abcdef0123456789abcdef");
    expect(text).toContain("https://wa.me/201229749608");
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('href="https://shop.test/ar/o/0123456789abcdef0123456789abcdef"');
  });

  it("keeps the phone, street and surname out", () => {
    const { text, html } = orderConfirmationEmail(base);
    expect(text).not.toContain("محمد");
    expect(html).not.toContain("محمد");
  });

  it("escapes customer-typed text in the HTML", () => {
    const { html } = orderConfirmationEmail({
      ...base,
      customerName: "<img src=x onerror=alert(1)>",
      city: '"><script>',
    });
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;img");
  });

  it("InstaPay: asks for the transfer within the window instead of promising a call", () => {
    const { subject, text } = orderConfirmationEmail({
      ...base,
      paymentMethod: "instapay",
      codFee: 0,
      total: 4490,
      instapayHours: 2,
    });
    expect(subject).toBe("طلبك اتحجز — باقي الدفع (MM-2026-KKYSGF) | M.M Bags");
    expect(text).toContain("حوّل 4,490 ج.م عبر InstaPay خلال ساعتين من وقت العمل");
    expect(text).not.toContain("خلال 24 ساعة");
    expect(text).not.toContain("رسوم الدفع عند الاستلام");
  });

  it("since 2026-12-28: shipping still to be agreed, total without it, no COD fee", () => {
    const { text } = orderConfirmationEmail({ ...base, shippingFee: null, codFee: 0, total: 4400 });
    expect(text).toContain("الشحن: بنحدده معاك عند التأكيد");
    expect(text).toContain("الإجمالي (من غير الشحن): 4,400 ج.م");
    expect(text).toContain("ونتفق على سعر الشحن خلال 24 ساعة");
    expect(text).toContain("من غير أي رسوم تحصيل");
    expect(text).not.toContain("رسوم الدفع عند الاستلام:");
  });

  it("since 2026-12-28, InstaPay: transfer the products, shipping agreed on the call", () => {
    const { text } = orderConfirmationEmail({
      ...base,
      locale: "en",
      paymentMethod: "instapay",
      shippingFee: null,
      codFee: 0,
      total: 4400,
      instapayHours: 2,
    });
    expect(text).toContain("Transfer LE 4,400 for the products via InstaPay");
    expect(text).toContain("We'll agree the shipping price with you when we call.");
    expect(text).toContain("Shipping: Agreed when we confirm");
    expect(text).toContain("Total (before shipping): LE 4,400");
  });

  it("shows free shipping and a coupon discount", () => {
    const { text } = orderConfirmationEmail({
      ...base,
      shippingFee: 0,
      discount: 440,
      couponCode: "MM-ABC234",
    });
    expect(text).toContain("الشحن: مجاني");
    expect(text).toContain("خصم (MM-ABC234): − 440 ج.م");
  });

  it("English", () => {
    const { subject, text, html } = orderConfirmationEmail({
      ...base,
      locale: "en",
      customerName: "Nada Mohamed",
      items: [{ name: "Milano Classic", qty: 1, unitPrice: 3500, color: "Petrol", option: "28 inch" }],
    });
    expect(subject).toBe("We've got your order MM-2026-KKYSGF | M.M Bags");
    expect(text).toContain("Hi Nada,");
    expect(text).toContain("• Milano Classic (Petrol, 28 inch) × 1 — LE 3,500");
    expect(text).toContain("Total: LE 4,542");
    expect(text).toContain("within 24 hours");
    expect(html).toContain('dir="ltr"');
  });

  it("copes with no name and no address", () => {
    const { text } = orderConfirmationEmail({ ...base, customerName: null, governorate: null, city: null });
    expect(text).toContain("أهلاً،");
    expect(text).not.toContain("التوصيل إلى");
  });
});
