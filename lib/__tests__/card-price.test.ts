import { describe, it, expect } from "vitest";
import { cardPrice, fromPriceLabel } from "@/lib/catalog-shared";

// Owner, 2026-12-16: a luggage set also sold as single suitcases shows its
// cheapest piece on the card, marked "يبدأ من".
describe("cardPrice", () => {
  const product = (base: number, overrides: (number | null)[], sale: number | null = null) => ({
    base_price: base,
    sale_price: sale,
    product_variants: overrides.map((price_override) => ({ price_override })),
  });

  it("shows the cheapest piece, from, when the pieces are priced differently", () => {
    expect(cardPrice(product(1025, [3550, 1025, 1500, 1800]))).toEqual({ price: 1025, from: true });
  });

  it("finds the cheapest piece even when base_price drifted above it", () => {
    expect(cardPrice(product(3550, [3550, 1025, 1500]))).toEqual({ price: 1025, from: true });
  });

  it("counts a variant without an override at the product price", () => {
    expect(cardPrice(product(3999, [null, 1150, 1650]))).toEqual({ price: 1150, from: true });
    expect(cardPrice(product(4000, [null, 3500], 3000))).toEqual({ price: 3000, from: true });
  });

  it("keeps the plain product price when every piece costs the same", () => {
    expect(cardPrice(product(1150, [null]))).toEqual({ price: 1150, from: false });
    expect(cardPrice(product(1150, [1150, null]))).toEqual({ price: 1150, from: false });
    expect(cardPrice(product(1200, [], 999))).toEqual({ price: 999, from: false });
    expect(cardPrice({ base_price: 800, sale_price: null })).toEqual({ price: 800, from: false });
  });

  it("labels the price in both languages", () => {
    expect(fromPriceLabel("ar")).toBe("يبدأ من");
    expect(fromPriceLabel("en")).toBe("From");
  });
});
