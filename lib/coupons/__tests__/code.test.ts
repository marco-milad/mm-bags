import { describe, expect, it } from "vitest";
import {
  COUPON_VALID_DAYS,
  couponDiscount,
  couponExpiry,
  generateCouponCode,
  normalizeCouponCode,
  parseManualCoupon,
} from "@/lib/coupons/code";
import { FREE_SHIPPING_THRESHOLD, calcTotals } from "@/lib/checkout/schema";

describe("generateCouponCode", () => {
  it("makes MM- + 6 unambiguous characters", () => {
    for (let i = 0; i < 200; i++) {
      const c = generateCouponCode();
      expect(c).toMatch(/^MM-[A-HJ-NP-Z2-9]{6}$/);
      expect(normalizeCouponCode(c)).toBe(c);
    }
  });

  it("maps bytes onto the alphabet without bias (every byte value is usable)", () => {
    expect(generateCouponCode(() => new Uint8Array([0, 31, 32, 63, 255, 128]))).toBe("MM-A9A99A");
  });
});

describe("normalizeCouponCode", () => {
  it("forgives case, spaces and dashes", () => {
    for (const raw of ["mm-abc234", "MMABC234", " mm abc 234 ", "mm–abc234", "MM_ABC234"]) {
      expect(normalizeCouponCode(raw)).toBe("MM-ABC234");
    }
  });

  it("rejects what can't be a code", () => {
    for (const raw of ["", "WELCOME10", "MM-ABC23", "MM-ABC2345", "MM-ABC0O1", "XX-ABC234", "x".repeat(21), null, 42, undefined]) {
      expect(normalizeCouponCode(raw)).toBeNull();
    }
  });
});

describe("couponDiscount", () => {
  it("is 10% rounded to the pound", () => {
    expect(couponDiscount(899, 10)).toBe(90);
    expect(couponDiscount(1650, 10)).toBe(165);
    expect(couponDiscount(1234, 10)).toBe(123);
  });
  it("is never negative or more than the subtotal", () => {
    expect(couponDiscount(0, 10)).toBe(0);
    expect(couponDiscount(-5, 10)).toBe(0);
    expect(couponDiscount(500, 0)).toBe(0);
    expect(couponDiscount(500, 250)).toBe(500);
  });
});

describe("couponExpiry", () => {
  it("is COUPON_VALID_DAYS later", () => {
    const from = new Date("2026-10-27T10:00:00Z");
    expect(couponExpiry(from).getTime() - from.getTime()).toBe(COUPON_VALID_DAYS * 86_400_000);
  });
});

describe("calcTotals with a coupon", () => {
  const items = [{ qty: 1, unitPrice: 4900 }, { qty: 2, unitPrice: 50 }]; // 5000

  it("takes 10% off the products only, keeps the area shipping and COD fee", () => {
    const t = calcTotals([{ qty: 1, unitPrice: 899 }], "cod", 10, 155);
    expect(t).toMatchObject({ subtotal: 899, discount: 90, shippingFee: 155, codFee: 30, total: 899 - 90 + 155 + 30 });
  });

  it("keeps free shipping when the coupon takes the total under the threshold", () => {
    const t = calcTotals(items, "instapay", 10, 155);
    expect(t.subtotal).toBe(5000);
    expect(t.discount).toBe(500);
    expect(t.shippingFee).toBe(0);
    expect(t.total).toBe(4500);
  });

  it("is unchanged without a coupon", () => {
    // 5,000 collected → 30 + 4×5 = 50, which pushes it to 5,050 → 55.
    expect(calcTotals(items, "cod", 0, 155)).toMatchObject({ subtotal: 5000, discount: 0, shippingFee: 0, codFee: 55, total: 5055 });
  });

  it("charges shipping just under the threshold (owner: free from 5,000)", () => {
    expect(FREE_SHIPPING_THRESHOLD).toBe(5000);
    const t = calcTotals([{ qty: 1, unitPrice: 4999 }], "instapay", 0, 155);
    expect(t).toMatchObject({ freeShipping: false, shippingFee: 155, total: 4999 + 155 });
  });
});

describe("calcTotals shipping by area", () => {
  it("marks shipping pending until an area is chosen", () => {
    const t = calcTotals([{ qty: 1, unitPrice: 1150 }], "instapay");
    expect(t.shippingPending).toBe(true);
    expect(t.shippingFee).toBe(0);
    expect(t.total).toBe(1150);
  });

  it("charges the area price and the COD fee on the collected amount", () => {
    const t = calcTotals([{ qty: 1, unitPrice: 1150 }], "cod", 0, 155);
    expect(t).toMatchObject({ shippingFee: 155, shippingPending: false, codFee: 35, total: 1150 + 155 + 35 });
  });

  it("has no COD fee with InstaPay", () => {
    expect(calcTotals([{ qty: 1, unitPrice: 1150 }], "instapay", 0, 135).codFee).toBe(0);
  });
});

describe("parseManualCoupon", () => {
  const ok = { phone: "01012345678", percent: "15", days: "14", locale: "ar" };

  it("reads the owner's terms, forgiving how the number is written", () => {
    const r = parseManualCoupon({ ...ok, phone: "+20 101 234 5678", percent: "١٥" });
    expect(r).toEqual({ ok: true, terms: { phoneKey: "1012345678", percentOff: 15, validDays: 14, locale: "ar" } });
  });

  it("English only when asked; Arabic otherwise", () => {
    const en = parseManualCoupon({ ...ok, locale: "en" });
    expect(en.ok && en.terms.locale).toBe("en");
    const other = parseManualCoupon({ ...ok, locale: "fr" });
    expect(other.ok && other.terms.locale).toBe("ar");
  });

  it("refuses a bad number, percentage or validity", () => {
    expect(parseManualCoupon({ ...ok, phone: "0101234" })).toEqual({ ok: false, reason: "invalid_phone" });
    expect(parseManualCoupon({ ...ok, percent: "0" })).toEqual({ ok: false, reason: "invalid_percent" });
    expect(parseManualCoupon({ ...ok, percent: "51" })).toEqual({ ok: false, reason: "invalid_percent" });
    expect(parseManualCoupon({ ...ok, percent: "12.5" })).toEqual({ ok: false, reason: "invalid_percent" });
    expect(parseManualCoupon({ ...ok, days: "0" })).toEqual({ ok: false, reason: "invalid_days" });
    expect(parseManualCoupon({ ...ok, days: "61" })).toEqual({ ok: false, reason: "invalid_days" });
  });
});
