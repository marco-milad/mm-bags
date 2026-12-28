import { describe, expect, it } from "vitest";
import { buildOffers, returnPolicy, shippingDetails, variantPrices } from "../offers";

const zones = [
  { governorate_code: "cairo", fee: 155 },
  { governorate_code: "cairo", fee: 165 },
  { governorate_code: "giza", fee: 155 },
  { governorate_code: "sohag", fee: 135 },
];
const base = { url: "https://x.test/ar/products/p", sellerName: "M.M Bags", zones };

describe("variantPrices", () => {
  it("uses the same rule as the buy box: override → sale → base", () => {
    expect(variantPrices([{ price_override: 1999, stock_qty: 1 }, { price_override: null, stock_qty: 1 }], 1500, 1150))
      .toEqual([1999, 1150]);
  });

  it("falls back to the product price when there are no variants", () => {
    expect(variantPrices([], 900, null)).toEqual([900]);
  });
});

describe("buildOffers", () => {
  it("emits one Offer when every size costs the same", () => {
    const o = buildOffers({ ...base, variants: [{ price_override: 745, stock_qty: 3 }, { price_override: 745, stock_qty: 0 }], base: 900, sale: null });
    expect(o["@type"]).toBe("Offer");
    expect(o.price).toBe("745.00");
    expect(o.availability).toBe("https://schema.org/InStock");
  });

  it("never emits an AggregateOffer (merchant listings require an Offer); mixed prices fall back to the lowest", () => {
    const o = buildOffers({ ...base, variants: [{ price_override: 1999, stock_qty: 2 }, { price_override: 2499, stock_qty: 0 }], base: 1500, sale: 1150 });
    expect(o["@type"]).toBe("Offer");
    expect(o.price).toBe("1999.00");
  });

  it("is OutOfStock only when no size has stock", () => {
    const o = buildOffers({ ...base, variants: [{ price_override: null, stock_qty: 0 }], base: 500, sale: null });
    expect(o.availability).toBe("https://schema.org/OutOfStock");
  });

  it("claims no shipping under the free threshold (the price is agreed on the call)", () => {
    const o = buildOffers({ ...base, variants: [], base: 500, sale: null });
    expect(o.shippingDetails).toBeUndefined();
    expect((o.hasMerchantReturnPolicy as Record<string, unknown>).merchantReturnDays).toBe(14);
  });

  it("carries free shipping from the threshold", () => {
    const o = buildOffers({ ...base, variants: [], base: 5000, sale: null });
    expect(o.shippingDetails).toBeTruthy();
  });
});

describe("returnPolicy", () => {
  it("prices the return leg at the typical area fee", () => {
    const amount = returnPolicy(zones).returnShippingFeesAmount as Record<string, unknown>;
    expect(amount.value).toBe(155);
  });

  it("claims no amount without areas", () => {
    expect(returnPolicy([]).returnShippingFeesAmount).toBeUndefined();
  });
});

describe("shippingDetails", () => {
  const rate = (d: Record<string, unknown>) => (d.shippingRate as Record<string, unknown>).value;
  const regions = (d: Record<string, unknown>) =>
    (d.shippingDestination as Record<string, unknown>).addressRegion;

  const transit = (d: Record<string, unknown>) =>
    ((d.deliveryTime as Record<string, unknown>).transitTime as Record<string, unknown>);

  it("states no rate under 5,000: shipping is agreed on the call since 2026-12-28", () => {
    expect(shippingDetails(4999)).toBeUndefined();
  });

  it("is free nationwide from 5,000, like checkout, with the two delivery windows", () => {
    const d = shippingDetails(5000)!;
    expect(d.map(rate)).toEqual([0, 0]);
    expect(regions(d[0])).toEqual(["EG-C", "EG-GZ"]);
    expect(transit(d[0])).toMatchObject({ minValue: 0, maxValue: 0 });
    expect(regions(d[1])).toHaveLength(25);
    expect(regions(d[1])).not.toContain("EG-C");
    expect(transit(d[1])).toMatchObject({ minValue: 1, maxValue: 2 });
  });
});
