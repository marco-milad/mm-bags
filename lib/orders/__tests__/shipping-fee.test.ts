import { describe, expect, it } from "vitest";
import { calcTotals } from "@/lib/checkout/schema";
import {
  canSetShippingFee,
  parseShippingFee,
  SHIPPING_FEE_MAX,
  totalsWithShippingFee,
  type ShippingFeeOrder,
} from "@/lib/orders/shipping-fee";

/** An order as checkout saves it since 2026-12-28: shipping not agreed yet. */
function placed(subtotal: number, payment: "cod" | "instapay"): ShippingFeeOrder {
  const t = calcTotals([{ qty: 1, unitPrice: subtotal }]);
  return {
    status: "pending",
    payment_method: payment,
    payment_status: "pending",
    shipping_fee: t.shippingFee,
    cod_fee: t.codFee,
    total: t.total,
  };
}

describe("parseShippingFee", () => {
  it("takes whole pounds from 0 (free) up to the ceiling", () => {
    expect(parseShippingFee(0)).toBe(0);
    expect(parseShippingFee(120)).toBe(120);
    expect(parseShippingFee(SHIPPING_FEE_MAX)).toBe(SHIPPING_FEE_MAX);
  });
  it("refuses what isn't a sensible price", () => {
    expect(parseShippingFee(-1)).toBeNull();
    expect(parseShippingFee(99.5)).toBeNull();
    expect(parseShippingFee(SHIPPING_FEE_MAX + 1)).toBeNull();
    expect(parseShippingFee(Number.NaN)).toBeNull();
  });
});

describe("canSetShippingFee", () => {
  it("only before the courier has the order", () => {
    expect(canSetShippingFee({ status: "pending" })).toBe(true);
    expect(canSetShippingFee({ status: "confirmed" })).toBe(true);
    expect(canSetShippingFee({ status: "shipped" })).toBe(false);
    expect(canSetShippingFee({ status: "delivered" })).toBe(false);
    expect(canSetShippingFee({ status: "cancelled" })).toBe(false);
  });
});

describe("totalsWithShippingFee", () => {
  it("adds the agreed price to a new order's total, with no COD fee", () => {
    const o = placed(2860, "cod");
    expect(o.shipping_fee).toBeNull();
    const t = totalsWithShippingFee(o, 120);
    expect(t).toMatchObject({ total: 2980, codFee: 0, change: 120, refund: 0, owed: 0 });
  });

  it("changing it moves the total by the difference only", () => {
    const o = { ...placed(2860, "cod"), shipping_fee: 120, total: 2980 };
    expect(totalsWithShippingFee(o, 90).total).toBe(2950);
    expect(totalsWithShippingFee(o, 0).total).toBe(2860);
  });

  it("keeps a discount already taken off the total", () => {
    // 2,860 less a 286 code = 2,574, then 100 shipping.
    const o = { ...placed(2860, "cod"), total: 2574 };
    expect(totalsWithShippingFee(o, 100).total).toBe(2674);
  });

  it("a paid InstaPay order says what the customer owes", () => {
    const o = { ...placed(2860, "instapay"), payment_status: "paid" as const };
    const t = totalsWithShippingFee(o, 150);
    expect(t.owed).toBe(150);
    expect(t.refund).toBe(0);
  });

  it("works the COD fee out again on an older order that has one", () => {
    // Old order: 900 products + 85 shipping + 30 fee = 1,015.
    const o: ShippingFeeOrder = { ...placed(900, "cod"), shipping_fee: 85, cod_fee: 30, total: 1015 };
    const t = totalsWithShippingFee(o, 150); // 1,050 before the fee → 35
    expect(t.codFee).toBe(35);
    expect(t.total).toBe(900 + 150 + 35);
  });
});
