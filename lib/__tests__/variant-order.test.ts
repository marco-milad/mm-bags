import { describe, it, expect } from "vitest";
import { inVariantOrder } from "@/lib/catalog-shared";

// PostgREST returns embedded variants in physical row order, which moves on
// every UPDATE. A stock edit on 2026-12-15 pushed Milano 302's first colour
// (Rose gold) to the end, so every colour showed its neighbour's photo.
describe("inVariantOrder", () => {
  const v = (sku: string, position?: number | null) => ({ sku, position });

  it("puts variants back in position order after an update reshuffled them", () => {
    const product = {
      product_variants: [v("BS-M302-002", 2), v("BS-M302-003", 3), v("BS-M302-001", 1)],
    };
    inVariantOrder(product);
    expect(product.product_variants.map((x) => x.sku)).toEqual([
      "BS-M302-001",
      "BS-M302-002",
      "BS-M302-003",
    ]);
  });

  it("keeps the incoming order when positions are missing (column not applied yet)", () => {
    const product = { product_variants: [v("B"), v("A"), v("C")] };
    expect(inVariantOrder(product).product_variants.map((x) => x.sku)).toEqual(["B", "A", "C"]);
  });

  it("returns the same product and tolerates a missing variant list", () => {
    const product = { product_variants: null };
    expect(inVariantOrder(product)).toBe(product);
  });
});
