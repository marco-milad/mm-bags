import { describe, expect, it } from "vitest";
import { calcTotals, FREE_SHIPPING_THRESHOLD } from "@/lib/checkout/schema";
import { couponDiscount } from "@/lib/coupons/code";
import { codFeeFor } from "@/lib/shipping/shared";
import {
  canSetManualDiscount,
  manualDiscountAmount,
  manualDiscountRoom,
  totalsWithManualDiscount,
  type ManualDiscountOrder,
} from "@/lib/orders/manual-discount";

/**
 * Checkout's money before 2026-12-28: area shipping and, on COD, the
 * courier's collection fee in the total. Orders placed then are still open
 * in admin, so the manual discount must keep handling them.
 */
function legacyTotals(subtotal: number, payment: "cod" | "instapay", percentOff = 0, zoneFee = 0) {
  const discount = couponDiscount(subtotal, percentOff);
  const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : zoneFee;
  const beforeCod = subtotal - discount + shippingFee;
  const codFee = payment === "cod" ? codFeeFor(beforeCod) : 0;
  return { subtotal, discount, shippingFee, codFee, total: beforeCod + codFee };
}

/** An order as the old checkout would have saved it, without a code. */
function placed(subtotal: number, payment: "cod" | "instapay", zoneFee = 0): ManualDiscountOrder {
  const t = legacyTotals(subtotal, payment, 0, zoneFee);
  return {
    status: "pending",
    payment_method: payment,
    payment_status: "pending",
    subtotal: t.subtotal,
    discount_amount: 0,
    loyalty_discount: 0,
    manual_discount: 0,
    cod_fee: t.codFee,
    total: t.total,
  };
}

describe("manualDiscountAmount", () => {
  it("takes a percentage of the products, rounded like a coupon", () => {
    expect(manualDiscountAmount("percent", 10, 5275)).toBe(528);
    expect(manualDiscountAmount("percent", 0, 5275)).toBe(0);
  });

  it("takes an amount in whole pounds", () => {
    expect(manualDiscountAmount("amount", 300, 5275)).toBe(300);
    expect(manualDiscountAmount("amount", 0, 5275)).toBe(0);
  });

  it("refuses what isn't a sensible number", () => {
    expect(manualDiscountAmount("percent", 101, 5275)).toBeNull();
    expect(manualDiscountAmount("percent", 2.5, 5275)).toBeNull();
    expect(manualDiscountAmount("amount", 300.5, 5275)).toBeNull();
    expect(manualDiscountAmount("amount", -1, 5275)).toBeNull();
    expect(manualDiscountAmount("amount", Number.NaN, 5275)).toBeNull();
  });
});

describe("manualDiscountRoom", () => {
  it("is the products less the discounts already on them", () => {
    const o = { ...placed(1000, "cod"), discount_amount: 100 };
    expect(manualDiscountRoom(o)).toBe(900);
  });
});

describe("canSetManualDiscount", () => {
  it("only before the courier has the order", () => {
    expect(canSetManualDiscount({ status: "pending" })).toBe(true);
    expect(canSetManualDiscount({ status: "processing" })).toBe(true);
    expect(canSetManualDiscount({ status: "shipped" })).toBe(false);
    expect(canSetManualDiscount({ status: "delivered" })).toBe(false);
    expect(canSetManualDiscount({ status: "cancelled" })).toBe(false);
  });
});

describe("totalsWithManualDiscount", () => {
  it("a manual 10% on a COD order lands on the total the 10% code would have given", () => {
    const o = placed(5275, "cod");
    const withCode = legacyTotals(5275, "cod", 10, 0);
    const t = totalsWithManualDiscount(o, manualDiscountAmount("percent", 10, o.subtotal)!);
    expect(t.total).toBe(withCode.total);
    expect(t.codFee).toBe(withCode.codFee);
    expect(t.change).toBe(withCode.total - o.total);
  });

  it("recalculates the COD fee when the amount crosses a band", () => {
    const o = placed(1100, "cod", 85); // 1,185 before the fee → 35
    expect(o.cod_fee).toBe(35);
    // 885 + 30 = 915 stays under 1,000 → 30. (At 985 the fee itself would
    // push it over, so it would stay 35, exactly like checkout.)
    const t = totalsWithManualDiscount(o, 300);
    expect(t.codFee).toBe(30);
    expect(t.total).toBe(885 + 30);
    expect(totalsWithManualDiscount(o, 200).codFee).toBe(35);
  });

  it("keeps shipping as charged", () => {
    const o = placed(1100, "cod", 85);
    const t = totalsWithManualDiscount(o, 100);
    expect(t.total - t.codFee).toBe(1100 - 100 + 85);
  });

  it("taking the discount off brings the old total back", () => {
    const o = placed(5275, "cod");
    const on = totalsWithManualDiscount(o, 528);
    const off = totalsWithManualDiscount({ ...o, manual_discount: 528, total: on.total, cod_fee: on.codFee }, 0);
    expect(off.total).toBe(o.total);
    expect(off.codFee).toBe(o.cod_fee);
  });

  it("a paid InstaPay order says how much to send back", () => {
    const o = { ...placed(5275, "instapay"), payment_status: "paid" as const };
    const t = totalsWithManualDiscount(o, 500);
    expect(t.total).toBe(4775);
    expect(t.codFee).toBe(0);
    expect(t.refund).toBe(500);
    expect(t.owed).toBe(0);
  });

  it("an unpaid order owes nothing back", () => {
    const t = totalsWithManualDiscount(placed(5275, "instapay"), 500);
    expect(t.refund).toBe(0);
  });

  it("a new order (no COD fee since 2026-12-28) just loses the discount", () => {
    const t0 = calcTotals([{ qty: 1, unitPrice: 2000 }]);
    const o: ManualDiscountOrder = { ...placed(2000, "cod"), cod_fee: t0.codFee, total: t0.total };
    const t = totalsWithManualDiscount(o, 200);
    expect(t.codFee).toBe(0);
    expect(t.total).toBe(1800);
  });

  it("leaves a COD order from before the fee existed without one", () => {
    const o: ManualDiscountOrder = { ...placed(2000, "cod"), cod_fee: 0, total: 2000 };
    const t = totalsWithManualDiscount(o, 200);
    expect(t.codFee).toBe(0);
    expect(t.total).toBe(1800);
  });
});
