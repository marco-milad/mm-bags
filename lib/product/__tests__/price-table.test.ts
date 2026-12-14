import { describe, expect, it } from "vitest";
import { colorsText, optionName, priceRange, priceRows, priceSentence, priceText } from "../price-table";

type Variant = Parameters<typeof priceRows>[1][number];
const v = (over: Partial<Variant>): Variant => ({
  size_inches: null,
  size_label_ar: null,
  color_hex: null,
  color_ar: null,
  color_en: null,
  price_override: null,
  stock_qty: 5,
  ...over,
});
const navy = { color_hex: "#00f", color_ar: "كحلي", color_en: "Navy" };
const black = { color_hex: "#000", color_ar: "أسود", color_en: "Black" };
const petrol = { color_hex: "#055", color_ar: "بترولي", color_en: "Petroleum" };
const five = { size_label_ar: "طقم ٥ قطع" };
const three = { size_label_ar: "طقم ٣ قطع" };
const product = { base_price: 3149, sale_price: null };

describe("priceRows", () => {
  const rows = priceRows(product, [
    v({ ...five, ...petrol, price_override: 4375, stock_qty: 0 }),
    v({ ...five, ...navy, price_override: 4049 }),
    v({ ...three, ...petrol, price_override: 3500 }),
    v({ ...three, ...navy }),
    v({ ...three, ...black, stock_qty: 0 }),
    v({ size_inches: 22, ...navy, price_override: 899 }),
  ]);

  it("makes one row per option and price: picker order, then cheapest first", () => {
    expect(rows.map((r) => [optionName(r.option, true), r.price])).toEqual([
      ["طقم ٥ قطع", 4049],
      ["طقم ٥ قطع", 4375],
      ["طقم ٣ قطع", 3149],
      ["طقم ٣ قطع", 3500],
      ["22 بوصة", 899],
    ]);
    expect(optionName(rows[0].option, false)).toBe("5-piece set");
    expect(optionName(rows[4].option, false)).toBe("22-inch");
  });

  it("marks sold-out colours instead of hiding them", () => {
    expect(colorsText(rows[2], true)).toBe("كحلي، أسود (خلصان)");
    expect(colorsText(rows[2], false)).toBe("Navy, Black (sold out)");
    expect(rows[2].inStock).toBe(true);
    // The whole row is sold out: the availability column says it once.
    expect(rows[1].inStock).toBe(false);
    expect(colorsText(rows[1], true)).toBe("بترولي");
  });

  it("prices like the buy box: override, then sale, then base", () => {
    const sale = { base_price: 1500, sale_price: 1150 };
    expect(priceRows(sale, [v(navy), v({ ...black, price_override: 1999 })]).map((r) => r.price)).toEqual([
      1150, 1999,
    ]);
  });

  it("lists sizes without colours", () => {
    const sized = priceRows({ base_price: 1150, sale_price: null }, [
      v({ size_inches: 30, price_override: 1999 }),
      v({ size_inches: 22 }),
    ]);
    expect(sized.map((r) => [r.option?.inches, r.price, r.colors.length])).toEqual([
      [22, 1150, 0],
      [30, 1999, 0],
    ]);
  });
});

describe("priceSentence", () => {
  it("replaces the table when only the colour differs", () => {
    const rows = priceRows(product, [v({ ...three, ...navy }), v({ ...three, ...black, stock_qty: 0 })]);
    expect(rows).toHaveLength(1);
    expect(priceSentence(rows[0], true)).toBe("طقم ٣ قطع بـ 3,149 ج.م في كل الألوان: كحلي، أسود (خلصان).");
    expect(priceSentence(rows[0], false)).toBe(
      "3-piece set: EGP 3,149 in every colour: Navy, Black (sold out).",
    );
  });

  it("names the size when there is only one", () => {
    const rows = priceRows(product, [v({ size_inches: 13, ...navy }), v({ size_inches: 13, ...black })]);
    expect(priceSentence(rows[0], true)).toBe("مقاس 13 بوصة بـ 3,149 ج.م في كل الألوان: كحلي، أسود.");
  });

  it("says when everything is sold out", () => {
    const rows = priceRows(product, [v({ ...navy, stock_qty: 0 }), v({ ...black, stock_qty: 0 })]);
    expect(priceSentence(rows[0], true)).toBe("السعر 3,149 ج.م في كل الألوان: كحلي، أسود. خلصان دلوقتي.");
  });
});

describe("priceRange", () => {
  const variants = [
    v({ price_override: 899, stock_qty: 0 }),
    v({ price_override: 1350 }),
    v({ price_override: 4549 }),
  ];
  it("starts from a price that can be bought", () => {
    expect(priceRange({ ...product, product_variants: variants })).toEqual({ min: 1350, max: 4549, inStock: true });
  });
  it("uses every price when all is sold out, and the product's without variants", () => {
    const out = variants.map((x) => ({ ...x, stock_qty: 0 }));
    expect(priceRange({ ...product, product_variants: out })).toEqual({ min: 899, max: 4549, inStock: false });
    expect(priceRange({ ...product, product_variants: [] }).min).toBe(3149);
  });
});

it("formats prices with Latin digits", () => {
  expect(priceText(3149, true)).toBe("3,149 ج.م");
  expect(priceText(3149, false)).toBe("EGP 3,149");
});
