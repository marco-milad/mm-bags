import { describe, expect, it } from "vitest";
import { orderAlert, type OrderAlertInput } from "../order-alert";

const base: OrderAlertInput = {
  id: "0b1d6c1e-0000-4000-8000-000000000001",
  orderNumber: "MM-2026-KKYSGF",
  customerName: "ندى محمد",
  governorate: "القاهرة",
  paymentMethod: "cod",
  total: 3690,
  couponCode: null,
  items: [{ name: "ميلانو كلاسيك", qty: 1, color: "بترولي", option: "طقم ٣ قطع" }],
};

describe("orderAlert", () => {
  it("says what was ordered, for how much, and links to the order", () => {
    const { subject, text } = orderAlert(base, "https://shop.test/");
    expect(subject).toBe("طلب جديد MM-2026-KKYSGF — 3,690 ج.م");
    expect(text).toContain("• ميلانو كلاسيك (بترولي، طقم ٣ قطع) × 1");
    expect(text).toContain("الدفع عند الاستلام");
    expect(text).toContain("https://shop.test/admin/orders/0b1d6c1e-0000-4000-8000-000000000001");
    expect(text).not.toContain("كود الخصم");
  });

  it("sends the first name only", () => {
    const { text } = orderAlert(base, "https://shop.test");
    expect(text).toContain("ندى — القاهرة");
    expect(text).not.toContain("محمد");
  });

  it("copes with missing details and shows a used coupon", () => {
    const { text } = orderAlert(
      {
        ...base,
        customerName: null,
        governorate: null,
        paymentMethod: "instapay",
        couponCode: "MM-ABC234",
        items: [{ name: null, qty: 2, color: null, option: null }],
      },
      "https://shop.test",
    );
    expect(text).toContain("• منتج × 2");
    expect(text).toContain("InstaPay");
    expect(text).toContain("كود الخصم: MM-ABC234");
  });
});
