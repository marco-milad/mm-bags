import { describe, it, expect } from "vitest";
import type { ProductVariant } from "@/lib/supabase/types";
import {
  isVariantPurchasable,
  optionKey,
  optionLabelEn,
  resolveOptionForColor,
  variantOptions,
} from "@/lib/product/variant-selection";

// Minimal variant factory — only the fields the resolver reads matter.
function v(
  color: string | null,
  size: number | null,
  stock: number,
  label: string | null = null,
): ProductVariant {
  return {
    id: `${color}-${size}-${label}`,
    product_id: "p1",
    color_hex: color,
    color_ar: null,
    color_en: null,
    size_inches: size,
    size_label_ar: label,
    is_set: label !== null && size === null,
    sku: null,
    stock_qty: stock,
    price_override: null,
    store_price_override: null,
    created_at: "",
  } as unknown as ProductVariant;
}
const IN = (n: number) => `in:${n}`;

describe("isVariantPurchasable", () => {
  it("is true only when stock > 0", () => {
    expect(isVariantPurchasable(v("black", 20, 3))).toBe(true);
    expect(isVariantPurchasable(v("black", 20, 0))).toBe(false);
  });
});

describe("optionKey / variantOptions", () => {
  it("keys singles by inches and sets by their label", () => {
    expect(optionKey(v("black", 22, 1, "الشنطة الصغيرة ٢٢"))).toBe("in:22");
    expect(optionKey(v("black", null, 1, " طقم ٣ قطع "))).toBe("lbl:طقم ٣ قطع");
    expect(optionKey(v("black", null, 1))).toBe(null);
  });

  it("lists named options first (in listed order), then inches ascending", () => {
    // The Milano shape: 5-piece set, 3-piece set, 22/26/30 singles.
    const vs = [
      v("black", null, 1, "طقم ٥ قطع"),
      v("black", null, 1, "طقم ٣ قطع"),
      v("black", 30, 1, "الشنطة الكبيرة ٣٠"),
      v("black", 22, 1, "الشنطة الصغيرة ٢٢"),
      v("navy", 26, 1, "الشنطة الوسط ٢٦"),
    ];
    const opts = variantOptions(vs);
    expect(opts.map((o) => o.key)).toEqual([
      "lbl:طقم ٥ قطع",
      "lbl:طقم ٣ قطع",
      "in:22",
      "in:26",
      "in:30",
    ]);
    expect(opts.map((o) => o.en)).toEqual(["5-piece set", "3-piece set", '22"', '26"', '30"']);
  });

  it("gives every colour×option its own key, so no variant is unreachable", () => {
    const vs = [v("black", null, 1, "طقم ٥ قطع"), v("black", null, 1, "طقم ٣ قطع")];
    expect(new Set(vs.map(optionKey)).size).toBe(2);
  });

  it("translates the catalogue's Arabic labels and leaves unknown ones as-is", () => {
    expect(optionLabelEn("طقم قطعتين")).toBe("2-piece set");
    expect(optionLabelEn("طقم ٤ قطع")).toBe("4-piece set");
    expect(optionLabelEn("الشنطة الكبيرة")).toBe("Large");
    expect(optionLabelEn("الشنطة الصغيرة")).toBe("Small");
    expect(optionLabelEn("باك + كروس")).toBe("باك + كروس");
  });
});

describe("resolveOptionForColor", () => {
  // black: 20,24 in stock. blue: 20 sold out, 28 in stock.
  const variants = [v("black", 20, 5), v("black", 24, 5), v("blue", 20, 0), v("blue", 28, 3)];

  it("Case A: keeps the current option when the new colour offers it", () => {
    expect(resolveOptionForColor(variants, "black", IN(24))).toBe(IN(24));
    // blue×20 exists (even though OOS) -> keep 20
    expect(resolveOptionForColor(variants, "blue", IN(20))).toBe(IN(20));
  });

  it("Case B: falls back to an existing option when the current one doesn't exist for the colour", () => {
    expect(resolveOptionForColor(variants, "blue", IN(24))).toBe(IN(28));
  });

  it("Case C: fallback prefers the first IN-STOCK option, deterministically", () => {
    const vs = [v("red", 30, 2), v("red", 26, 2), v("red", 22, 0)];
    expect(resolveOptionForColor(vs, "red", IN(99))).toBe(IN(26));
    const vs2 = [v("red", 30, 1), v("red", 26, 1)];
    expect(resolveOptionForColor(vs2, "red", IN(99))).toBe(IN(26));
  });

  it("Case D: colour fully sold out -> first existing option (keeps Notify-me reachable)", () => {
    const vs = [v("gray", 34, 0), v("gray", 30, 0)];
    expect(resolveOptionForColor(vs, "gray", IN(99))).toBe(IN(30));
  });

  it("sets and singles: keeps a set across colours, falls back when a colour lacks it", () => {
    const vs = [
      v("black", null, 2, "طقم ٣ قطع"),
      v("black", 22, 2),
      v("pink", null, 0, "طقم ٣ قطع"),
      v("pink", 22, 4),
      v("gold", 22, 1),
    ];
    expect(resolveOptionForColor(vs, "pink", "lbl:طقم ٣ قطع")).toBe("lbl:طقم ٣ قطع");
    expect(resolveOptionForColor(vs, "gold", "lbl:طقم ٣ قطع")).toBe(IN(22));
  });

  it("returns the null option for products with no sizes or sets", () => {
    const vs = [v("mono", null, 5)];
    expect(resolveOptionForColor(vs, "mono", null)).toBe(null);
  });

  it("returns current when the colour has no variants at all", () => {
    expect(resolveOptionForColor(variants, "ffffff", IN(24))).toBe(IN(24));
  });
});
